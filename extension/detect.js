// Pure detection logic. Returns a reason string, or null if no evidence.
const AI_HOSTS = [
  "cdn.midjourney.com", "oaidalleapiprodscus.blob.core.windows.net",
  "image.civitai.com", "image.pollinations.ai", "replicate.delivery",
  "thispersondoesnotexist.com"
];

export function checkUrl(url) {
  try {
    const host = new URL(url).hostname;
    const hit = AI_HOSTS.find(h => host === h || host.endsWith("." + h));
    return hit ? `AI generator site (${hit})` : null;
  } catch { return null; }
}

export function checkBytes(bytes) {
  const text = new TextDecoder("latin1").decode(bytes);
  // IPTC "digital source type", also used inside C2PA Content Credentials.
  // Matches trainedAlgorithmicMedia and compositeWithTrainedAlgorithmicMedia.
  if (/trainedAlgorithmicMedia/i.test(text)) return "File metadata says AI generated";
  if (/Made with Google AI/.test(text)) return "Google AI credit in metadata";
  // PNG text chunks written by Stable Diffusion web UIs and ComfyUI
  if (/(tEXt|iTXt)parameters\0[\s\S]{0,4000}Steps: \d+/.test(text)) return "Stable Diffusion settings in file";
  if (/(tEXt|iTXt)(prompt|workflow)\0[\s\S]{0,4000}"class_type"/.test(text)) return "ComfyUI workflow in file";
  return null;
}
