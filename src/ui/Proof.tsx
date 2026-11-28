import { days } from '../content';
import { Front, Message } from './Reader';

/** ?proof: every card, front and back, on one scrolling page. */
export default function Proof() {
  return (
    <main className="proof">
      <h1>Proof: all 25 cards</h1>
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
