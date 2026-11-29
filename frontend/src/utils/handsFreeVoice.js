/**
 * Hands-Free Voice Interaction Module for MEDIVO
 *
 * Automatically activates voice listening after a spoken reminder finishes,
 * allowing the patient to respond with voice commands:
 *   - "I have taken it"  → CONFIRM
 *   - "Snooze for 10 minutes" → SNOOZE
 *   - "I haven't taken it" → NOT_TAKEN
 *   - "Repeat reminder"  → REPEAT
 *
 * Supports English (en), Hindi (hi), and Telugu (te).
 * This module is completely isolated and does not modify existing voice.js.
 */

const LANG_LOCALE = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
};

// ── Command keyword maps per language ──────────────────────────────────

const COMMAND_PATTERNS = {
  en: {
    CONFIRM: [
      'taken', 'i have taken', 'took it', 'done', 'yes', 'confirm',
      'i took', 'medicine taken', 'already taken', 'had it',
    ],
    SNOOZE: [
      'snooze', 'later', 'remind me later', 'not now', 'wait',
      'snooze for', 'remind later', 'after some time',
    ],
    NOT_TAKEN: [
      'not taken', "haven't taken", 'i have not taken', 'didn\'t take',
      'no', 'skip', 'missed', 'i did not take',
    ],
    REPEAT: [
      'repeat', 'say again', 'repeat reminder', 'tell me again',
      'what medicine', 'which medicine', 'again',
    ],
  },
  hi: {
    CONFIRM: [
      'ली', 'ले ली', 'दवा ली', 'दवाई ली', 'खा ली', 'हाँ', 'हां',
      'ले लिया', 'ली है', 'खा लिया', 'मैंने ली',
    ],
    SNOOZE: [
      'बाद में', 'थोड़ी देर बाद', 'याद दिलाना', 'अभी नहीं',
      'रुको', 'बाद', 'थोड़ी देर', 'कुछ देर बाद',
    ],
    NOT_TAKEN: [
      'नहीं ली', 'नहीं खाई', 'नहीं लिया', 'मैंने नहीं ली',
      'छोड़ दी', 'नहीं', 'skip',
    ],
    REPEAT: [
      'दोबारा', 'फिर से', 'दोबारा बताओ', 'फिर बोलो',
      'कौन सी दवा', 'दोहराओ',
    ],
  },
  te: {
    CONFIRM: [
      'వేసుకున్నాను', 'తీసుకున్నాను', 'వేసుకున్న', 'మందు వేసుకున్నాను',
      'అవును', 'తీసుకున్న', 'వేశాను',
    ],
    SNOOZE: [
      'తర్వాత', 'కొంచెం సేపటి తర్వాత', 'ఆలస్యంగా', 'ఇప్పుడు వద్దు',
      'తర్వాత చెప్పు', 'కాసేపు ఆగు',
    ],
    NOT_TAKEN: [
      'వేసుకోలేదు', 'తీసుకోలేదు', 'లేదు', 'వద్దు',
      'skip', 'మిస్', 'వేయలేదు',
    ],
    REPEAT: [
      'మళ్ళీ', 'మళ్ళీ చెప్పు', 'ఏ మందు', 'దయచేసి మళ్ళీ',
      'రిపీట్',
    ],
  },
};

// ── Spoken confirmation messages ───────────────────────────────────────

const CONFIRMATIONS = {
  en: {
    CONFIRM: 'Medicine marked as taken. Great job!',
    SNOOZE: 'Reminder snoozed. I will remind you again in 5 minutes.',
    NOT_TAKEN: 'Recorded that you have not taken the medicine.',
    REPEAT: 'Let me repeat the reminder.',
    UNKNOWN: 'Sorry, I did not understand. Please say Taken, Snooze, Not Taken, or Repeat.',
    LISTENING: 'I am listening. Say Taken, Snooze, Not Taken, or Repeat.',
    MIC_ERROR: 'Could not access the microphone. Please use the buttons on screen.',
    NOT_SUPPORTED: 'Voice recognition is not supported in this browser.',
  },
  hi: {
    CONFIRM: 'दवा ली गई के रूप में चिह्नित किया गया। बहुत अच्छे!',
    SNOOZE: 'रिमाइंडर बाद में आएगा। 5 मिनट में फिर याद दिलाऊँगा।',
    NOT_TAKEN: 'दर्ज किया गया कि आपने दवा नहीं ली।',
    REPEAT: 'रिमाइंडर दोबारा सुनिए।',
    UNKNOWN: 'माफ़ कीजिए, समझ नहीं आया। कृपया बोलें: दवा ली, बाद में, नहीं ली, या दोबारा।',
    LISTENING: 'मैं सुन रहा हूँ। बोलिए: दवा ली, बाद में, नहीं ली, या दोबारा।',
    MIC_ERROR: 'माइक्रोफ़ोन नहीं मिला। कृपया स्क्रीन पर दिए बटन का उपयोग करें।',
    NOT_SUPPORTED: 'इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है।',
  },
  te: {
    CONFIRM: 'మందు వేసుకున్నట్లు నమోదు చేయబడింది. చాలా బాగు!',
    SNOOZE: 'రిమైండర్ ఆలస్యం చేయబడింది. 5 నిమిషాల్లో మళ్ళీ గుర్తు చేస్తాను.',
    NOT_TAKEN: 'మీరు మందు వేసుకోలేదని నమోదు చేయబడింది.',
    REPEAT: 'రిమైండర్ మళ్ళీ వినండి.',
    UNKNOWN: 'క్షమించండి, అర్థం కాలేదు. దయచేసి చెప్పండి: వేసుకున్నాను, తర్వాత, వేసుకోలేదు, లేదా మళ్ళీ.',
    LISTENING: 'నేను వింటున్నాను. చెప్పండి: వేసుకున్నాను, తర్వాత, వేసుకోలేదు, లేదా మళ్ళీ.',
    MIC_ERROR: 'మైక్రోఫోన్ అందుబాటులో లేదు. దయచేసి స్క్రీన్‌పై ఉన్న బటన్లు ఉపయోగించండి.',
    NOT_SUPPORTED: 'ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు.',
  },
};

// ── Internal state ─────────────────────────────────────────────────────

let activeRecognition = null;
let isListening = false;

// ── Public API ─────────────────────────────────────────────────────────

/**
 * Check whether the browser supports SpeechRecognition.
 */
export function isHandsFreeSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Stop any in-progress hands-free listening session.
 */
export function stopHandsFreeListen() {
  if (activeRecognition) {
    try { activeRecognition.abort(); } catch { /* ignore */ }
    activeRecognition = null;
  }
  isListening = false;
}

/**
 * Returns true if hands-free is currently listening.
 */
export function isHandsFreeListening() {
  return isListening;
}

/**
 * Speak a confirmation message using the browser's speech synthesis.
 * Returns a Promise that resolves when speaking finishes.
 */
export function speakConfirmation(messageKey, language = 'en') {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      resolve();
      return;
    }
    const msgs = CONFIRMATIONS[language] || CONFIRMATIONS.en;
    const text = msgs[messageKey] || msgs.UNKNOWN;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANG_LOCALE[language] || 'en-IN';
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);

    // Safety timeout — resolve even if onend never fires
    setTimeout(resolve, 8000);
  });
}

function matchesKeyword(text, keyword, language) {
  const kw = keyword.toLowerCase();
  if (language === 'en') {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
  }
  return text.includes(kw);
}

/**
 * Parse a transcript into a command.
 * Returns one of: 'CONFIRM', 'SNOOZE', 'NOT_TAKEN', 'REPEAT', 'UNKNOWN'.
 */
export function parseCommand(transcript, language = 'en') {
  const text = transcript.toLowerCase().trim();
  const patterns = COMMAND_PATTERNS[language] || COMMAND_PATTERNS.en;

  // Check NOT_TAKEN before CONFIRM because "not taken" contains "taken"
  for (const cmd of ['NOT_TAKEN', 'CONFIRM', 'SNOOZE', 'REPEAT']) {
    for (const keyword of patterns[cmd]) {
      if (matchesKeyword(text, keyword, language)) {
        return cmd;
      }
    }
  }
  return 'UNKNOWN';
}

/**
 * Start hands-free voice listening.
 *
 * @param {Object} options
 * @param {string} options.language        - 'en' | 'hi' | 'te'
 * @param {Function} options.onCommand     - Called with (command, transcript) when a command is recognized
 * @param {Function} options.onStatusChange - Called with (status) for UI updates:
 *                                           'LISTENING', 'PROCESSING', 'DONE', 'ERROR', 'UNSUPPORTED'
 * @param {Function} options.onError       - Called with (errorMessage) on failure
 * @param {number} [options.maxRetries=1]  - Retries on UNKNOWN before giving up
 */
export function startHandsFreeListen({
  language = 'en',
  onCommand,
  onStatusChange,
  onError,
  maxRetries = 1,
}) {
  // Stop any previous session
  stopHandsFreeListen();

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    onStatusChange?.('UNSUPPORTED');
    onError?.(CONFIRMATIONS[language]?.NOT_SUPPORTED || CONFIRMATIONS.en.NOT_SUPPORTED);
    return;
  }

  let retryCount = 0;

  const startRecognition = () => {
    const recognition = new SpeechRecognition();
    recognition.lang = LANG_LOCALE[language] || 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;
    recognition.continuous = false;

    activeRecognition = recognition;
    isListening = true;
    onStatusChange?.('LISTENING');

    recognition.onresult = (event) => {
      isListening = false;
      onStatusChange?.('PROCESSING');

      // Check all alternatives for best match
      let bestCommand = 'UNKNOWN';
      let bestTranscript = '';
      for (let i = 0; i < event.results[0].length; i++) {
        const alt = event.results[0][i].transcript;
        const cmd = parseCommand(alt, language);
        if (cmd !== 'UNKNOWN') {
          bestCommand = cmd;
          bestTranscript = alt;
          break;
        }
        if (i === 0) bestTranscript = alt;
      }
      if (bestCommand === 'UNKNOWN') {
        bestTranscript = event.results[0][0].transcript;
      }

      if (bestCommand === 'UNKNOWN' && retryCount < maxRetries) {
        retryCount++;
        // Speak "did not understand" then retry
        speakConfirmation('UNKNOWN', language).then(() => {
          startRecognition();
        });
        return;
      }

      onCommand?.(bestCommand, bestTranscript);
      onStatusChange?.('DONE');
      activeRecognition = null;
    };

    recognition.onerror = (event) => {
      isListening = false;
      activeRecognition = null;

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        onStatusChange?.('ERROR');
        onError?.(CONFIRMATIONS[language]?.MIC_ERROR || CONFIRMATIONS.en.MIC_ERROR);
      } else if (event.error === 'no-speech') {
        // No speech detected — just stop gracefully
        onStatusChange?.('DONE');
      } else if (event.error === 'aborted') {
        // Intentionally aborted — do nothing
        onStatusChange?.('DONE');
      } else {
        onStatusChange?.('ERROR');
        onError?.(event.error || 'Speech recognition error');
      }
    };

    recognition.onend = () => {
      // If still marked as listening (no result came), clean up
      if (isListening) {
        isListening = false;
        activeRecognition = null;
        onStatusChange?.('DONE');
      }
    };

    try {
      recognition.start();
    } catch (err) {
      isListening = false;
      activeRecognition = null;
      onStatusChange?.('ERROR');
      onError?.(err.message || 'Failed to start voice recognition');
    }
  };

  startRecognition();
}

/**
 * Orchestrate the full hands-free flow:
 * 1. Wait for the spoken reminder (SpeechSynthesis) to finish
 * 2. Play a short "listening" confirmation
 * 3. Auto-start voice recognition
 * 4. Parse the command and speak confirmation
 * 5. Invoke the callback with the action
 *
 * @param {Object} options
 * @param {string} options.medicineName
 * @param {string} options.dosage
 * @param {string} options.language
 * @param {number} options.doseId
 * @param {number} options.notificationId
 * @param {Function} options.onAction      - Called with (action, doseId, notificationId)
 *                                           action: 'taken' | 'snooze' | 'not_taken' | 'repeat' | null
 * @param {Function} options.onStatusChange - Called with (status, message?) for UI
 * @param {Function} options.speakReminderFn - The existing speakReminder function to call for REPEAT
 */
export async function runHandsFreeFlow({
  medicineName,
  dosage = '',
  language = 'en',
  doseId,
  notificationId,
  onAction,
  onStatusChange,
  speakReminderFn,
}) {
  if (!isHandsFreeSupported()) {
    onStatusChange?.('UNSUPPORTED', CONFIRMATIONS[language]?.NOT_SUPPORTED);
    return;
  }

  // Wait for the spoken reminder (SpeechSynthesis) to finish before prompting
  if ('speechSynthesis' in window) {
    await new Promise((resolve) => {
      const start = Date.now();
      const check = () => {
        if (!window.speechSynthesis.speaking || Date.now() - start > 15000) {
          resolve();
        } else {
          setTimeout(check, 200);
        }
      };
      setTimeout(check, 400);
    });
  } else {
    await new Promise((r) => setTimeout(r, 500));
  }

  // Speak "I am listening..." prompt
  await speakConfirmation('LISTENING', language);

  // Start listening
  startHandsFreeListen({
    language,
    maxRetries: 1,
    onStatusChange: (status) => {
      onStatusChange?.(status);
    },
    onError: (errorMsg) => {
      onStatusChange?.('ERROR', errorMsg);
    },
    onCommand: async (command, transcript) => {
      onStatusChange?.('PROCESSING', transcript);

      // Speak confirmation
      await speakConfirmation(command, language);

      switch (command) {
        case 'CONFIRM':
          onAction?.('taken', doseId, notificationId);
          break;
        case 'SNOOZE':
          onAction?.('snooze', doseId, notificationId);
          break;
        case 'NOT_TAKEN':
          onAction?.('not_taken', doseId, notificationId);
          break;
        case 'REPEAT':
          // Re-speak the reminder, then restart the flow
          if (speakReminderFn) {
            speakReminderFn(medicineName, dosage, language);
            // Wait for speech to finish, then re-listen
            const waitForSpeech = () => new Promise((resolve) => {
              const check = () => {
                if (!window.speechSynthesis.speaking) {
                  resolve();
                } else {
                  setTimeout(check, 200);
                }
              };
              setTimeout(check, 500);
            });
            await waitForSpeech();
            // Recursively restart the flow
            runHandsFreeFlow({
              medicineName,
              dosage,
              language,
              doseId,
              notificationId,
              onAction,
              onStatusChange,
              speakReminderFn,
            });
          }
          break;
        default:
          // UNKNOWN — do nothing, the spoken "did not understand" already played
          onStatusChange?.('DONE');
          break;
      }
    },
  });
}
