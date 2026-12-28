// What the demo flows share: it sends a request through the gateway, prints it
// with its answer and stops if the answer is not the expected one.
import { createInterface } from 'node:readline/promises';

const GATEWAY = 'http://localhost:8080/api';
const pause = !process.argv.includes('--no-pause');
let step = 0;

function print(value) {
  // The password comes from .env and the token gives access: neither goes on the screen.
  const hide = (key, item) => (key === 'password' || key === 'accessToken' ? '...' : item);
  console.log(JSON.stringify(value, hide, 2));
}

export async function request(title, { method = 'POST', path, body, token, expect }) {
  console.log(`\n=== ${++step}. ${title}`);
  console.log(`${method} ${GATEWAY}${path}`);
  if (body) print(body);
  if (pause) {
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    await terminal.question('Press Enter to send');
    terminal.close();
  }

  const response = await fetch(GATEWAY + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  }).catch(() => stop('The gateway does not answer: start the services with "docker compose up -d --build".'));
  const text = await response.text();
  let answer = text;
  try {
    answer = JSON.parse(text);
  } catch {
    // Not JSON, for example an error page of Nginx: shown as it is.
  }
  console.log(`--> ${response.status}`);
  if (text) print(answer);

  if (response.status !== expect) {
    stop(
      `Expected ${expect}.` +
        (response.status === 409 ? ' The demo has already run on this data: see "Start again" in docs/demo/README.md.' : ''),
    );
  }
  return answer;
}

export function note(text) {
  console.log(`\n${text}`);
}

export function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}
