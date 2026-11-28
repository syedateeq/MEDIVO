const LANG_LOCALE = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
};

export function speakReminder(medicineName, dosage = '', language = 'en') {
  if (!('speechSynthesis' in window)) {
    return false;
  }
  window.speechSynthesis.cancel();

  let text;
  if (language === 'hi') {
    text = `दवा लेने का समय हो गया है। कृपया ${medicineName} ${dosage} लें।`;
  } else if (language === 'te') {
    text = `మందు వేసుకునే సమయం అయింది. దయచేసి ${medicineName} ${dosage} వేసుకోండి.`;
  } else {
    text = `It is time to take your medicine: ${medicineName} ${dosage}.`;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LANG_LOCALE[language] || 'en-IN';
  utterance.rate = 0.9; // slightly slower for elderly clarity
  utterance.pitch = 1.0;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function isSpeechRecognitionSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function listenForVoiceCommand(language = 'en', onCommand, onError) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    onError?.('Voice recognition is not supported in this browser.');
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = LANG_LOCALE[language] || 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript.toLowerCase().trim();
    if (
      transcript.includes('taken') ||
      transcript.includes('yes') ||
      transcript.includes('confirm') ||
      transcript.includes('done') ||
      transcript.includes('liya') ||
      transcript.includes('haan')
    ) {
      onCommand('CONFIRM', transcript);
    } else if (
      transcript.includes('snooze') ||
      transcript.includes('later') ||
      transcript.includes('wait') ||
      transcript.includes('baad')
    ) {
      onCommand('SNOOZE', transcript);
    } else if (transcript.includes('skip') || transcript.includes('no')) {
      onCommand('SKIP', transcript);
    } else {
      onCommand('UNKNOWN', transcript);
    }
  };

  recognition.onerror = (event) => {
    onError?.(event.error || 'Could not recognize speech');
  };

  recognition.start();
  return recognition;
}
