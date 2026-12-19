import { NightScene } from '../components/NightScene'
import { Shell } from '../components/Shell'
import { ArchitectureDiagram } from '../site/Diagrams'

export function About() {
  return (
    <Shell current="about" flush>
      <section className="band" aria-labelledby="about-h">
        <div className="wrap hero-grid">
          <div>
            <h1 id="about-h" className="band-h1 enter">One sack of jute can get a dog through a cold night</h1>
            <p className="band-sub enter" style={{ animationDelay: '90ms' }}>
              People notice shivering strays every winter evening. Most walk on, because they do not know who would come.
            </p>
          </div>
          <NightScene />
        </div>
      </section>

      <div className="wrap main about">
        <section aria-labelledby="steps-h">
          <h2 id="steps-h" className="h1">From a photo to a warm spot</h2>
          <ol className="steps">
            <li>
              <h3 className="h2">Report it</h3>
              <p>Take a photo and drop a pin. No account. A photo without a dog is turned away.</p>
            </li>
            <li>
              <h3 className="h2">Volunteers hear, nearest first</h3>
              <p>Those within 1 km are told at once, then those further out, then a coordinator. Puppies or a night at 10 °C or colder move twice as fast.</p>
            </li>
            <li>
              <h3 className="h2">One person claims it</h3>
              <p>Only they get the exact spot. If they do not mark it covered in time, it opens again.</p>
            </li>
            <li>
              <h3 className="h2">Cover is down</h3>
              <p>A gunny sack, an old blanket or straw on a dry spot, out of the wind.</p>
            </li>
          </ol>
        </section>

        <section className="about-aws" aria-labelledby="aws-h">
          <h2 id="aws-h" className="h1">Two people cannot claim the same dog</h2>
          <div className="about-split">
            <ul className="points">
              <li>
                <h3 className="h2">One winner</h3>
                <p>A claim is a single conditional write in DynamoDB. The second tap is told someone else got there.</p>
              </li>
              <li>
                <h3 className="h2">Old timers stand down</h3>
                <p>Every claim or release starts a new cycle. A Step Functions run from an older cycle wakes, sees that, and does nothing.</p>
              </li>
              <li>
                <h3 className="h2">No double emails</h3>
                <p>Each alert is reserved before it is sent, so a retried step cannot send it twice.</p>
              </li>
              <li>
                <h3 className="h2">Duplicates merge</h3>
                <p>A report within 75 m of an open one asks “is this the same dog?” before adding a second pin.</p>
              </li>
            </ul>
            <div className="card diagram-card">
              <ArchitectureDiagram />
            </div>
          </div>
        </section>
      </div>
    </Shell>
  )
}
