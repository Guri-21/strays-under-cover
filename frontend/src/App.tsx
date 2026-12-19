import { useRoute } from './router'
import { About } from './screens/About'
import { Home } from './screens/Home'
import { ReportDetail } from './screens/ReportDetail'
import { ReportForm } from './screens/ReportForm'
import { Volunteer } from './screens/Volunteer'

export default function App() {
  const route = useRoute()
  switch (route.name) {
    case 'report':
      return <ReportForm />
    case 'detail':
      return <ReportDetail key={route.id} id={route.id} />
    case 'volunteer':
      return <Volunteer next={route.next} />
    case 'about':
      return <About />
    default:
      return <Home />
  }
}
