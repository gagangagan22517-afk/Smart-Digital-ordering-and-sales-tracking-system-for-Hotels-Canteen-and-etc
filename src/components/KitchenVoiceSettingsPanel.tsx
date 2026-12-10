import { useEffect, useMemo, useState } from 'react';
import { Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import {
  buildAnnouncementScripts,
  DEFAULT_KITCHEN_VOICE_SETTINGS,
  isKannadaSpeechVoice,
  SAMPLE_ANNOUNCEMENT_ORDER,
  sortVoicesForKitchen,
  speakKitchenOrderAnnouncement,
  stopKitchenSpeech,
  type AnnouncementLanguageMode,
  type KitchenVoiceSettings,
} from '../lib/kitchenVoice';

interface KitchenVoiceSettingsPanelProps {
  settings: KitchenVoiceSettings;
  onChange: (next: KitchenVoiceSettings) => void;
}

const LANGUAGE_OPTIONS: Array<{ value: AnnouncementLanguageMode; label: string }> = [
  { value: 'kn-en', label: 'Kannada + English' },
  { value: 'kn', label: 'Kannada Only' },
  { value: 'en', label: 'English Only' },
];

export default function KitchenVoiceSettingsPanel({
  settings,
  onChange,
}: KitchenVoiceSettingsPanelProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testing, setTesting] = useState(false);

  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!speechSupported) return;
    const synth = window.speechSynthesis;

    const refreshVoices = () => {
      const list = synth.getVoices();
      setVoices(sortVoicesForKitchen(list));
    };

    refreshVoices();
    synth.addEventListener('voiceschanged', refreshVoices);
    return () => {
      synth.removeEventListener('voiceschanged', refreshVoices);
    };
  }, [speechSupported]);

  const kannadaVoices = useMemo(() => voices.filter((v) => isKannadaSpeechVoice(v)), [voices]);
  const preview = useMemo(
    () => buildAnnouncementScripts(SAMPLE_ANNOUNCEMENT_ORDER, settings.includeNotes),
    [settings.includeNotes]
  );

  function updateField<K extends keyof KitchenVoiceSettings>(key: K, value: KitchenVoiceSettings[K]) {
    onChange({ ...settings, [key]: value });
  }

  function handleTestAnnouncement() {
    if (!speechSupported) return;
    setTesting(true);
    speakKitchenOrderAnnouncement(SAMPLE_ANNOUNCEMENT_ORDER, settings, {
      interrupt: true,
      force: true,
    });
    window.setTimeout(() => setTesting(false), 900);
  }

  function handleStopSpeech() {
    stopKitchenSpeech();
    setTesting(false);
  }

  function handleReset() {
    stopKitchenSpeech();
    onChange({ ...DEFAULT_KITCHEN_VOICE_SETTINGS, enabled: settings.enabled });
  }

  return (
    <section
      aria-label="Voice synthesis settings"
      className="bg-[#14171C] border-b border-[#262B33] px-6 lg:px-10 py-6"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#262B33]">
          <div>
            <h2 className="text-base font-semibold text-[#F5F4F0] tracking-tight">
              Voice Synthesis Settings
            </h2>
            <p className="text-xs text-[#B4B8BF] mt-1">
              {speechSupported
                ? `Configure speed, pitch, voice selection, and Kannada announcements · ${voices.length} browser ${
                    voices.length === 1 ? 'voice' : 'voices'
                  } available`
                : 'Speech synthesis is unavailable in this browser environment'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleStopSpeech}
              disabled={!speechSupported}
              className="px-3.5 py-2 border border-[#262B33] bg-[#0D0F12] hover:border-[#495160] disabled:opacity-40 text-xs font-medium text-[#C2C6CE] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Stop</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="px-3.5 py-2 border border-[#262B33] bg-[#0D0F12] hover:border-[#495160] text-xs font-medium text-[#C2C6CE] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={handleTestAnnouncement}
              disabled={!speechSupported}
              className="px-4 py-2 bg-[#D8B55B] hover:bg-[#E7CA78] disabled:opacity-40 text-[#0D0F12] text-xs font-semibold flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{testing ? 'Speaking...' : 'Test Announcement'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {/* Announcement Language */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#F5F4F0]">Announcement Language</span>
              <span className="text-[11px] font-mono text-[#D8B55B] tabular-nums">
                {settings.languageMode === 'kn-en'
                  ? 'EN + KN'
                  : settings.languageMode === 'kn'
                  ? 'kn-IN'
                  : 'en-IN'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5 bg-[#0D0F12] p-1 border border-[#262B33]">
              {LANGUAGE_OPTIONS.map((option) => {
                const active = settings.languageMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateField('languageMode', option.value)}
                    className={`px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#D8B55B] text-[#0D0F12] font-semibold'
                        : 'text-[#B4B8BF] hover:text-white hover:bg-[#1B1F26]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={settings.includeNotes}
                onChange={(e) => updateField('includeNotes', e.target.checked)}
                className="w-4 h-4 accent-[#D8B55B] bg-[#0D0F12] border border-[#262B33]"
              />
              <span className="text-xs text-[#C2C6CE]">Read guest item notes aloud</span>
            </label>
          </div>

          {/* Speech Speed */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="kitchen-speech-rate" className="text-xs font-medium text-[#F5F4F0]">
                Speech Speed
              </label>
              <span className="text-xs font-mono font-semibold text-[#D8B55B] tabular-nums">
                {settings.rate.toFixed(2)}×
              </span>
            </div>

            <input
              id="kitchen-speech-rate"
              type="range"
              min={0.5}
              max={1.75}
              step={0.05}
              value={settings.rate}
              onChange={(e) => updateField('rate', Number(e.target.value))}
              className="w-full h-1.5 bg-[#262B33] accent-[#D8B55B] cursor-pointer"
            />

            <div className="flex items-center justify-between text-[11px] font-mono text-[#8C939E] tabular-nums">
              <span>0.50× Slow</span>
              <span>1.00× Normal</span>
              <span>1.75× Fast</span>
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              {[
                { label: '0.8×', val: 0.8 },
                { label: '1.0×', val: 1.0 },
                { label: '1.25×', val: 1.25 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateField('rate', preset.val)}
                  className={`flex-1 py-1.5 border text-xs font-mono tabular-nums transition-colors ${
                    Math.abs(settings.rate - preset.val) < 0.01
                      ? 'border-[#D8B55B] bg-[#D8B55B]/15 text-[#EAD28B]'
                      : 'border-[#262B33] bg-[#0D0F12] text-[#B4B8BF] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Voice Pitch */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="kitchen-speech-pitch" className="text-xs font-medium text-[#F5F4F0]">
                Voice Pitch
              </label>
              <span className="text-xs font-mono font-semibold text-[#D8B55B] tabular-nums">
                {settings.pitch.toFixed(2)}
              </span>
            </div>

            <input
              id="kitchen-speech-pitch"
              type="range"
              min={0.5}
              max={1.6}
              step={0.05}
              value={settings.pitch}
              onChange={(e) => updateField('pitch', Number(e.target.value))}
              className="w-full h-1.5 bg-[#262B33] accent-[#D8B55B] cursor-pointer"
            />

            <div className="flex items-center justify-between text-[11px] font-mono text-[#8C939E] tabular-nums">
              <span>0.50 Deep</span>
              <span>1.00 Natural</span>
              <span>1.60 Bright</span>
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              {[
                { label: '0.85', val: 0.85 },
                { label: '1.00', val: 1.0 },
                { label: '1.20', val: 1.2 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateField('pitch', preset.val)}
                  className={`flex-1 py-1.5 border text-xs font-mono tabular-nums transition-colors ${
                    Math.abs(settings.pitch - preset.val) < 0.01
                      ? 'border-[#D8B55B] bg-[#D8B55B]/15 text-[#EAD28B]'
                      : 'border-[#262B33] bg-[#0D0F12] text-[#B4B8BF] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Voice Selectors */}
          <div className="space-y-3.5">
            <div className={settings.languageMode === 'kn' ? 'opacity-50 transition-opacity' : ''}>
              <label
                htmlFor="kitchen-english-voice"
                className="block text-xs font-medium text-[#F5F4F0] mb-1.5"
              >
                English Voice
              </label>
              <select
                id="kitchen-english-voice"
                value={settings.englishVoiceURI}
                onChange={(e) => updateField('englishVoiceURI', e.target.value)}
                disabled={!speechSupported || settings.languageMode === 'kn'}
                className="w-full px-3 py-2 bg-[#0D0F12] border border-[#262B33] focus:border-[#D8B55B] focus:outline-none text-xs text-[#F5F4F0]"
              >
                <option value="">Auto (Prefer Indian English · en-IN)</option>
                {voices.map((voice) => (
                  <option key={`en-${voice.voiceURI}`} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </div>

            <div className={settings.languageMode === 'en' ? 'opacity-50 transition-opacity' : ''}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="kitchen-kannada-voice"
                  className="block text-xs font-medium text-[#F5F4F0]"
                >
                  Kannada Voice (ಕನ್ನಡ)
                </label>
                <span className="text-[11px] font-mono text-emerald-400 tabular-nums">
                  {kannadaVoices.length > 0
                    ? `${kannadaVoices.length} kn-IN ready`
                    : 'kn-IN fallback'}
                </span>
              </div>
              <select
                id="kitchen-kannada-voice"
                value={settings.kannadaVoiceURI}
                onChange={(e) => updateField('kannadaVoiceURI', e.target.value)}
                disabled={!speechSupported || settings.languageMode === 'en'}
                className="w-full px-3 py-2 bg-[#0D0F12] border border-[#262B33] focus:border-[#D8B55B] focus:outline-none text-xs text-[#F5F4F0]"
              >
                <option value="">Auto-detect Kannada (kn-IN)</option>
                {voices.map((voice) => (
                  <option key={`kn-${voice.voiceURI}`} value={voice.voiceURI}>
                    {isKannadaSpeechVoice(voice) ? `★ ${voice.name}` : voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Script Preview */}
        <div className="pt-4 border-t border-[#262B33] grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {settings.languageMode !== 'kn' && (
            <div className="flex items-start gap-2.5 text-[#C2C6CE]">
              <Volume2 className="w-4 h-4 text-[#D8B55B] shrink-0 mt-0.5" />
              <div>
                <span className="text-[#8C939E] mr-2">English script:</span>
                <span>{preview.english}</span>
              </div>
            </div>
          )}

          {settings.languageMode !== 'en' && (
            <div className="flex items-start gap-2.5 text-[#C2C6CE]">
              <Volume2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-[#8C939E] mr-2">Kannada script:</span>
                <span lang="kn">{preview.kannada}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
