import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  confirmSignUp,
  fetchAuthSession,
  getCurrentUser,
  resendSignUpCode,
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  signUp as amplifySignUp,
} from 'aws-amplify/auth'
import { Hub } from 'aws-amplify/utils'

type AuthState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; email: string }

interface AuthApi {
  state: AuthState
  /** 'done' when signed in, 'confirm' when the account still needs its email code. */
  signIn: (email: string, password: string) => Promise<'done' | 'confirm'>
  signUp: (email: string, password: string) => Promise<void>
  confirm: (email: string, code: string) => Promise<void>
  resend: (email: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthApi | null>(null)

const MOCK = import.meta.env.MODE === 'mock'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(
    MOCK ? { status: 'signedIn', email: 'meera@example.com' } : { status: 'loading' },
  )

  const refresh = useCallback(async () => {
    if (MOCK) return // dev:mock has no Cognito; the fake user stays signed in
    try {
      const user = await getCurrentUser()
      // In a pool where the email is the sign-in name, Cognito's own username is an opaque UUID.
      // Prefer the email typed at sign-in, then the email claim in the ID token; never show the UUID.
      let email = user.signInDetails?.loginId ?? ''
      if (!email) {
        const claim = (await fetchAuthSession()).tokens?.idToken?.payload.email
        email = typeof claim === 'string' ? claim : ''
      }
      setState({ status: 'signedIn', email })
    } catch {
      setState({ status: 'signedOut' })
    }
  }, [])

  useEffect(() => {
    if (MOCK) return
    void refresh()
    // If the refresh token itself is rejected, drop the stale session instead of looping on 401s.
    return Hub.listen('auth', ({ payload }) => {
      if (payload.event === 'tokenRefresh_failure') void amplifySignOut().then(refresh)
      else if (payload.event === 'signedIn' || payload.event === 'signedOut') void refresh()
    })
  }, [refresh])

  const api = useMemo<AuthApi>(
    () => ({
      state,
      async signIn(email, password) {
        if (MOCK) {
          setState({ status: 'signedIn', email })
          return 'done'
        }
        try {
          const result = await amplifySignIn({ username: email, password })
          if (result.nextStep.signInStep === 'CONFIRM_SIGN_UP') return 'confirm'
          await refresh()
          return 'done'
        } catch (e) {
          // Already signed in on this device: just pick that session up.
          if (e instanceof Error && e.name === 'UserAlreadyAuthenticatedException') {
            await refresh()
            return 'done'
          }
          throw e
        }
      },
      async signUp(email, password) {
        await amplifySignUp({ username: email, password, options: { userAttributes: { email } } })
      },
      async confirm(email, code) {
        await confirmSignUp({ username: email, confirmationCode: code.trim() })
      },
      async resend(email) {
        await resendSignUpCode({ username: email })
      },
      async signOut() {
        if (MOCK) return setState({ status: 'signedOut' })
        await amplifySignOut()
        await refresh()
      },
    }),
    [state, refresh],
  )

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

/** Turns Cognito error names into one plain sentence that says what to do next. */
export function friendlyAuthError(err: unknown): string {
  const name = err instanceof Error ? err.name : ''
  switch (name) {
    case 'NotAuthorizedException':
    case 'UserNotFoundException':
      return 'That email and password do not match. Check them and try again.'
    case 'UsernameExistsException':
      return 'That email already has an account. Use Sign in instead.'
    case 'InvalidPasswordException':
      return 'Use a password with at least 8 characters, including a lowercase letter and a number.'
    case 'InvalidParameterException':
      return 'Check your email address and password, then try again.'
    case 'CodeMismatchException':
      return 'That code is not right. Use the newest code from your email.'
    case 'ExpiredCodeException':
      return 'That code has expired. Choose “Send a new code”.'
    case 'LimitExceededException':
    case 'TooManyRequestsException':
    case 'TooManyFailedAttemptsException':
      return 'Too many attempts. Wait a few minutes and try again.'
    case 'NetworkError':
      return "Can't reach the sign-in service. Check your connection."
    default:
      return 'Sign-in did not work. Try again in a moment.'
  }
}
