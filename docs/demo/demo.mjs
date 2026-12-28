// What the demo flows share: it sends a request through the gateway, prints it
// with its answer and stops if the answer is not the expected one.
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';

const GATEWAY = 'http://localhost:8080/api';
const pause = !process.argv.includes('--no-pause');
let step = 0;

function print(value) {
  // The password comes from .env and the token gives access: neither goes on the screen.
  const hide = (key, item) => (key === 'password' || key === 'accessToken' ? '...' : item);
  console.log(JSON.stringify(value, hide, 2));
}

async function send({ method, path, body, token }) {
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
  return { response, text, answer };
}

export async function request(title, options) {
  const { method = 'POST', path, body, token, expect } = options;
  console.log(`\n=== ${++step}. ${title}`);
  console.log(`${method} ${GATEWAY}${path}`);
  if (body) print(body);
  if (pause) {
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    await terminal.question('Press Enter to send');
    terminal.close();
  }

  let { response, text, answer } = await send({ method, path, body, token });
  // Data that comes with an event can take a few seconds: ask again until it is there.
  for (let attempt = 0; options.until && !options.until(answer) && attempt < 15; attempt++) {
    if (attempt === 0) console.log('Waiting for the data...');
    await new Promise((resolve) => setTimeout(resolve, 1000));
    ({ response, text, answer } = await send({ method, path, body, token }));
  }
  console.log(`--> ${response.status}`);
  if (text) print(answer);

  if (response.status !== expect) {
    stop(
      `Expected ${expect}.` +
        ([409, 410].includes(response.status) ? ' The demo has already run on this data: see "Start again" in docs/demo/README.md.' : ''),
    );
  }
  if (options.until && !options.until(answer)) stop(options.missing);
  return answer;
}

// The PoC does not send emails: the link of an invitation is in the log of
// identity. The one of an owner comes with an event, so it can take a moment.
export async function invitationPath(email) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const log = execFileSync('docker', ['compose', 'logs', '--no-log-prefix', 'identity'], {
      cwd: new URL('../..', import.meta.url),
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    const line = log.split('\n').findLast((text) => text.includes(`Simulated email to ${email}:`));
    const link = line?.match(/http\S+\/accept/)?.[0];
    if (link) return link.slice(GATEWAY.length);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return stop(`No invitation for ${email} in the log of identity: run the flows in order, on the same data.`);
}

export function note(text) {
  console.log(`\n${text}`);
}

export function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}
