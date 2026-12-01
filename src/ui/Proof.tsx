import { accentFor } from '../config';
import { days, type Day } from '../content';
import type { DayFile } from '../schema';
import { Front, Message } from './Reader';

// content/TEMPLATE.md, shown first: every kind of content a message can hold.
const art = import.meta.glob<string>('../../content/art/*', { eager: true, query: '?url', import: 'default' });
const file = Object.values(import.meta.glob<DayFile>('../../content/TEMPLATE.md', { eager: true, import: 'default' }))[0];
const template: Day = { ...file, day: 0, artUrl: art[`../../content/${file.art}`], color: accentFor(1, file.accent) };

/** ?proof: every card, front and back, on one scrolling page. */
export default function Proof() {
  return (
    <main className="proof">
      <h1>Proof: all 25 cards</h1>
      <section id="proof-template" className="proof-template">
        <p className="proof-label">
          Template <span>content/TEMPLATE.md: every kind of content, to copy from</span>
        </p>
        <div className="proof-pair">
          <div className="face front">
            <Front day={template} eager={false} />
          </div>
          <div className="face back">
            <Message day={template} />
          </div>
        </div>
      </section>
      <ol>
        {days.map((day) => (
          <li key={day.day} id={`proof-${day.day}`}>
            <p className="proof-label">
              Day {day.day} <span>content/days/{String(day.day).padStart(2, '0')}.md</span>
            </p>
            <div className="proof-pair">
              <div className="face front">
                <Front day={day} eager={false} />
              </div>
              <div className="face back">
                <Message day={day} />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}
