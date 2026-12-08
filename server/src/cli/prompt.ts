import { createInterface } from "node:readline";

export type Ask = (question: string, options?: { hidden?: boolean }) => Promise<string>;

/**
 * Asks questions in the terminal, one line per answer. One interface for the whole script: a second one would lose
 * the answers already piped in. Hidden answers (passwords) are not echoed.
 */
export const createPrompt = (input: NodeJS.ReadableStream & { isTTY?: boolean }, output: NodeJS.WritableStream) => {
  const rl = createInterface({ input, output, terminal: Boolean(input.isTTY) });
  rl.setPrompt("");
  let muted = false;
  // readline echoes what is typed through this method: skip it while a password is typed
  const echo = rl as unknown as { _writeToOutput: (text: string) => void };
  const writeToOutput = echo._writeToOutput.bind(rl);
  echo._writeToOutput = (text) => {
    if (!muted) writeToOutput(text);
  };

  // Lines typed (or piped) before a question is asked wait in the iterator's buffer instead of being lost
  const lines = rl[Symbol.asyncIterator]();

  const ask: Ask = async (question, { hidden = false } = {}) => {
    output.write(question);
    muted = hidden;
    const { value, done } = await lines.next();
    muted = false;
    if (done) throw new Error("No answer: the input was closed");
    if (hidden) output.write("\n");
    return String(value).trim();
  };

  return { ask, close: () => rl.close() };
};
