import { useState } from "react";
import "./RollingNumber.css";

const fastestRollMs = 720;
const rollLimitMs = 2600;

function RollingNumber({ value }) {
  const [display, setDisplay] = useState({ value, previous: value, roll: 0 });
  if (display.value !== value) {
    setDisplay({ value, previous: display.value, roll: display.roll + 1 });
  }

  const text = String(value);
  const previous = String(display.previous).padStart(text.length).slice(-text.length);
  const decreasing = value < display.previous;

  return (
    <span className="rolling-number">
      <span className="rolling-number-label">{text}</span>
      <span aria-hidden="true">
        {Array.from(text, (digit, index) => {
          const rolls = text.slice(0, index + 1) !== previous.slice(0, index + 1);
          if (!rolls || !/^[0-9]$/.test(digit) || !/^[0-9]$/.test(previous[index])) return digit;
          const place = text.length - index - 1;
          const duration = rollLimitMs - (rollLimitMs - fastestRollMs) * 0.65 ** place;
          return (
            <span
              className="rolling-number-digit"
              key={`${display.roll}-${place}`}
              style={{ "--rolling-number-duration": `${Math.round(duration)}ms` }}
            >
              <span className={decreasing ? "rolling-number-reel rolling-number-decreasing" : "rolling-number-reel"}>
                <span className="rolling-number-new">{digit}</span>
                <span className="rolling-number-old">{previous[index]}</span>
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

export default RollingNumber;
