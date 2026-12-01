import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from 'firebase/auth';
import { getFirebaseApp } from './notificationService';

let recaptchaVerifier: RecaptchaVerifier | null = null;

export function clearRecaptcha(containerId = 'recaptcha-container') {
  if (recaptchaVerifier) {
    try {
      recaptchaVerifier.clear();
    } catch {
      // ignore
    }
    recaptchaVerifier = null;
  }
  if (typeof document !== 'undefined') {
    const el = document.getElementById(containerId);
    if (el) {
      el.innerHTML = '';
    }
  }
}

/**
 * Envía un código SMS OTP al número E.164 usando Firebase Phone Auth (Web)
 * con reCAPTCHA invisible en el contenedor especificado.
 */
export async function sendFirebaseSmsOtp(
  phoneE164: string,
  containerId = 'recaptcha-container',
): Promise<ConfirmationResult> {
  const auth = getAuth(getFirebaseApp());
  auth.languageCode = 'es';

  clearRecaptcha(containerId);
  recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
    size: 'invisible',
  });

  return await signInWithPhoneNumber(auth, phoneE164, recaptchaVerifier);
}

/**
 * Confirma el código OTP de 6 dígitos y retorna el Firebase ID Token firmado.
 * Luego cierra la sesión temporal de Firebase Auth.
 */
export async function confirmFirebaseSmsOtp(
  confirmationResult: ConfirmationResult,
  code: string,
): Promise<string> {
  const credential = await confirmationResult.confirm(code.trim());
  const idToken = await credential.user.getIdToken();
  try {
    const auth = getAuth(getFirebaseApp());
    await auth.signOut();
  } catch {
    // ignore
  }
  return idToken;
}
