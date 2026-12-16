import { useState } from "react";
import "./RollingNumber.css";

const fastestRollMs = 180;
const rollLimitMs = 650;

function RollingNumber({ value, turn }) {
  const [display, setDisplay] = useState({ value, turn, previous: value });
  if (display.value !== value || display.turn !== turn) {
    setDisplay({ value, turn, previous: display.turn === turn ? value : display.value });
  }

  const text = String(value);
  const previous = String(display.previous).padStart(text.length).slice(-text.length);
  const direction = value >= display.previous ? "up" : "down";

  return (
    <span className="rolling-number">
      <span className="rolling-number-label">{text}</span>
      <span aria-hidden="true">
        {Array.from(text, (digit, index) => {
          if (digit === previous[index] || !/^[0-9]$/.test(digit)) return digit;
          const place = text.length - index - 1;
          const duration = rollLimitMs - (rollLimitMs - fastestRollMs) * 0.65 ** place;
          return (
            <span
              className="rolling-number-digit"
              key={`${turn}-${place}`}
              style={{ "--rolling-number-duration": `${Math.round(duration)}ms` }}
            >
              <span className={`rolling-number-reel rolling-number-${direction}`}>
                <span className="rolling-number-old">{previous[index]}</span>
                <span className="rolling-number-new">{digit}</span>
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

export default RollingNumber;
