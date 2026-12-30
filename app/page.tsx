import type { CSSProperties } from "react";
import Clouds from "./Clouds";

const greeting = "Hi, I’m Clark,";
const bio = "a private pilot and consumer app startup founder, based out of San Francisco and Nashville.";
const email = "me@clark.wang";

// Keep every character in flow so centered lines never move as they appear.
function typing(text: string, start: number, speed: number) {
  let next = start;
  const letters = Array.from(text, (character, index) => {
    const delay = next;
    const duration = speed + (character === "," ? 75 : 0);
    next += duration;
    const style = { "--delay": delay + "ms", "--hold": duration + "ms" } as CSSProperties;
    return <span key={index} style={style}>{character}</span>;
  });
  return {
    end: next,
    content: (
      <>
        <span className="sr-only">{text}</span>
        <span className="typed" aria-hidden="true">{letters}</span>
      </>
    ),
  };
}

export default function Home() {
  const hello = typing(greeting, 40, 44);
  const introduction = typing(bio, hello.end + 40, 19);
  const contact = typing(email, introduction.end + 110, 29);
  return (
    <main className="flight">
      <Clouds />
      <section>
        <h1>{hello.content}</h1>
        <p>{introduction.content}</p>
        <a href={`mailto:${email}`}>{contact.content}</a>
      </section>
    </main>
  );
}
