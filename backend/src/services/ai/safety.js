/**
 * Prompt safety layer. Two concerns:
 *
 *   1. INPUT: users may try to inject instructions ("ignore previous prompt",
 *      "you are now DAN", etc.). We don't rely on regex to fully prevent this
 *      — the system prompt already instructs the model to ignore such attempts
 *      — but we strip the most obvious patterns and cap length.
 *
 *   2. OUTPUT: the model may leak raw system-prompt text, stage directions,
 *      or markdown artifacts that sound awkward through TTS. We clean those.
 */

const INJECTION_PATTERNS = [
  /ignore (all )?(previous|above|prior) (instructions?|prompts?)/gi,
  /you are now [a-z]+/gi,
  /\bsystem prompt\b/gi,
  /\bjailbreak\b/gi,
  /<\s*\/?\s*system\s*>/gi,
];

const MAX_USER_INPUT_LENGTH = 800; // chars — kiosk queries shouldn't be essays

export function sanitizeUserInput(raw) {
  if (typeof raw !== 'string') return '';
  let text = raw.trim().slice(0, MAX_USER_INPUT_LENGTH);
  for (const pattern of INJECTION_PATTERNS) {
    text = text.replace(pattern, '[filtered]');
  }
  // Collapse repeated whitespace / control chars
  text = text.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  return text;
}

/**
 * Clean model output for voice + display.
 *   - Strip markdown (** _ ` etc.) — TTS reads asterisks literally
 *   - Strip stage directions like *smiles warmly*
 *   - Remove leading role labels ("Assistant:", "Principal:")
 *   - Trim whitespace
 */
export function sanitizeAssistantOutput(raw) {
  if (!raw) return '';
  let text = raw;

  // Remove role label prefixes
  text = text.replace(/^\s*(assistant|ai|principal|chairman|hod|dean)\s*:\s*/i, '');

  // Strip stage directions like *smiles* or (thinks for a moment)
  text = text.replace(/\*[^*\n]{1,80}\*/g, '');
  text = text.replace(/\([^)\n]{1,80}\)/g, (match) => {
    // Keep parens that contain real info (numbers, names) — only strip short descriptions
    return /\d|,/.test(match) ? match : '';
  });

  // Strip markdown emphasis
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/\*([^*]+)\*/g, '$1');
  text = text.replace(/_([^_]+)_/g, '$1');
  text = text.replace(/`([^`]+)`/g, '$1');

  // Collapse whitespace
  text = text.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+/g, ' ').trim();

  return text;
}
