export type Language = 'vi' | 'en';
export type VoicePreference = 'male' | 'female';
export type Appearance = 'neo' | 'sketch';
export type SelectionLookup = 'pill' | 'instant' | 'off';
export type SoundProfile = 'warm' | 'crisp' | 'soft';
export type SoundVolume = 'low' | 'medium' | 'high';
export type Preferences = {
  language: Language;
  voice: VoicePreference;
  appearance: Appearance;
  soundEffects: boolean;
  soundProfile: SoundProfile;
  soundVolume: SoundVolume;
  selectionLookup: SelectionLookup;
};
export const defaultPreferences: Preferences = {
  language: 'vi',
  voice: 'male',
  appearance: 'neo',
  soundEffects: true,
  soundProfile: 'warm',
  soundVolume: 'medium',
  selectionLookup: 'pill',
};
export const languages: { value: Language; name: string; flag: string }[] = [
  { value: 'vi', name: 'Tiếng Việt', flag: 'VN' },
  { value: 'en', name: 'English', flag: 'US' },
];
const vi = {
  home: 'Trang chủ',
  roadmap: 'Lộ trình học',
  notebook: 'Sổ tay từ vựng',
  wordSets: 'Bộ từ',
  personalNotebook: 'Sổ tay',
  grammar: 'Ngữ pháp',
  listening: 'Shadowing & Dictation',
  settings: 'Cài đặt',
  login: 'Đăng nhập',
  account: 'Tài khoản',
  settingsIntro: 'Tùy chỉnh ngôn ngữ, giọng đọc và giao diện.',
  language: 'Ngôn ngữ',
  languageNote: 'Thay đổi ngôn ngữ giao diện. Nội dung bài học vẫn giữ nguyên.',
  voice: 'Giọng đọc',
  male: 'Giọng nam',
  female: 'Giọng nữ',
  voiceNote:
    'Ưu tiên giọng đã chọn khi nghe phát âm. Nếu thiết bị không có giọng phù hợp, dùng giọng tiếng Anh sẵn có.',
  soundEffects: 'Âm thanh hiệu ứng',
  soundEffectsNote:
    'Âm gỗ marimba ấm tai cho đúng, sai, combo và hoàn thành. Không ảnh hưởng phát âm tiếng Anh.',
  soundOn: 'Bật',
  soundOff: 'Tắt',
  soundProfile: 'Chất âm',
  soundWarm: 'Ấm áp',
  soundCrisp: 'Trong trẻo',
  soundSoft: 'Dịu nhẹ',
  soundVolume: 'Âm lượng',
  volumeLow: 'Nhỏ',
  volumeMedium: 'Vừa',
  volumeHigh: 'Rõ',
  soundPreview: 'Nghe thử',
  previewCorrect: 'Đúng',
  previewCombo: 'Combo',
  previewIncorrect: 'Sai',
  mode: 'Chế độ',
  light: 'Sáng',
  dark: 'Tối',
  system: 'Theo hệ thống',
  appearance: 'Kiểu giao diện',
  neo: 'Neo',
  sketch: 'Vẽ tay',
  styleNote: 'Vẽ tay: thêm nét bút phác lên thẻ và nút. Màu sáng/tối vẫn giữ nguyên.',
  closeSettings: 'Đóng cài đặt',
  openSettings: 'Mở cài đặt',
  saved: 'Tùy chọn tự động lưu trên thiết bị này.',
  storageError: 'Chưa lưu được tùy chọn. Thay đổi vẫn áp dụng trong tab này.',
  register: 'Tạo tài khoản',
  loginWelcome: 'Chào mừng bạn quay lại với sổ tay tiếng Anh.',
  registerWelcome: 'Bắt đầu hành trình học tiếng Anh cùng TomTOEIC.',
  name: 'Tên hiển thị',
  email: 'Email',
  password: 'Mật khẩu',
  processing: 'Đang xử lý…',
  loading: 'Đang tải tài khoản…',
  firstVisit: 'Lần đầu đến với TomTOEIC?',
  alreadyAccount: 'Bạn đã có tài khoản?',
  googleLogin: 'Đăng nhập bằng Google',
  closeLogin: 'Đóng đăng nhập',
  or: 'HOẶC',
};
type Labels = { [Key in keyof typeof vi]: string };
export const translations: Record<Language, Labels> = {
  vi,
  en: {
    soundEffects: 'Sound effects',
    soundEffectsNote:
      'Warm rosewood answer, combo and completion sounds. English pronunciation is unaffected.',
    soundOn: 'On',
    soundOff: 'Off',
    soundProfile: 'Tone',
    soundWarm: 'Warm',
    soundCrisp: 'Crisp',
    soundSoft: 'Soft',
    soundVolume: 'Volume',
    volumeLow: 'Quiet',
    volumeMedium: 'Medium',
    volumeHigh: 'Clear',
    soundPreview: 'Preview',
    previewCorrect: 'Correct',
    previewCombo: 'Combo',
    previewIncorrect: 'Wrong',
    home: 'Home',
    roadmap: 'Learning path',
    notebook: 'Vocabulary notebook',
    wordSets: 'Word sets',
    personalNotebook: 'Notebook',
    grammar: 'Grammar',
    listening: 'Shadowing & Dictation',
    settings: 'Settings',
    login: 'Sign in',
    account: 'Account',
    settingsIntro: 'Choose your language, voice and appearance.',
    language: 'Language',
    languageNote: 'Changes the interface language. Lesson content stays the same.',
    voice: 'Reading voice',
    male: 'Male voice',
    female: 'Female voice',
    voiceNote:
      'Uses your preferred voice when available. Otherwise, uses an English voice on your device.',
    mode: 'Mode',
    light: 'Light',
    dark: 'Dark',
    system: 'Use system setting',
    appearance: 'Interface style',
    neo: 'Neo',
    sketch: 'Hand-drawn',
    styleNote: 'Hand-drawn: sketch lines on cards and buttons. Keeps your light/dark colors.',
    closeSettings: 'Close settings',
    openSettings: 'Open settings',
    saved: 'Preferences are saved automatically on this device.',
    storageError: 'Could not save preferences. Changes still apply in this tab.',
    register: 'Create account',
    loginWelcome: 'Welcome back to your English notebook.',
    registerWelcome: 'Start learning English with TomTOEIC.',
    name: 'Display name',
    email: 'Email',
    password: 'Password',
    processing: 'Working…',
    loading: 'Loading account…',
    firstVisit: 'New to TomTOEIC?',
    alreadyAccount: 'Already have an account?',
    googleLogin: 'Sign in with Google',
    closeLogin: 'Close sign in',
    or: 'OR',
  },
};

export function parsePreferences(raw: string | null): Preferences {
  try {
    const value = JSON.parse(raw || '{}');
    return {
      language: languages.some(item => item.value === value?.language) ? value.language : 'vi',
      voice: value?.voice === 'female' ? 'female' : 'male',
      appearance: value?.appearance === 'sketch' ? 'sketch' : 'neo',
      soundEffects: value?.soundEffects !== false,
      soundProfile: ['warm', 'crisp', 'soft'].includes(value?.soundProfile)
        ? value.soundProfile
        : 'warm',
      soundVolume: ['low', 'medium', 'high'].includes(value?.soundVolume)
        ? value.soundVolume
        : 'medium',
      selectionLookup: ['pill', 'instant', 'off'].includes(value?.selectionLookup)
        ? value.selectionLookup
        : 'pill',
    };
  } catch {
    return defaultPreferences;
  }
}

export function selectVoice(
  voices: SpeechSynthesisVoice[],
  dialect: string,
  preference: VoicePreference
) {
  const english = voices.filter(voice => /^en(?:[-_]|$)/i.test(voice.lang));
  const matchingDialect = english.filter(
    voice => voice.lang.toLowerCase() === dialect.toLowerCase()
  );
  // The browser API has no gender metadata; prefer recognizable voice names and fall back.
  const names =
    preference === 'male'
      ? /\b(David|Mark|Guy|Ryan|Andrew|Brian|Eric|George|James|Daniel|Oliver|Thomas)\b/i
      : /\b(Zira|Aria|Jenny|Sonia|Libby|Emma|Michelle|Ana|Natasha|Susan|Hazel|Samantha|Victoria|Karen|Moira)\b/i;
  return (
    matchingDialect.find(voice => names.test(voice.name)) ??
    english.find(voice => names.test(voice.name)) ??
    matchingDialect[0] ??
    english[0]
  );
}
