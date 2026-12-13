import { ScenePreset } from '../types/studio';

export const ATTACHED_SAMPLE_IMAGE_URL =
  '/assets/aistudio/file_000000004674821188047920fbc90207_9d929927.png';

export const HYENA_AMHARIC_LINE =
  'ሰው ሁሉ እኔን ይስቅብኛል፤ ግን እኔ ስቄ ስጀምር ሁሉም ይፈራል! 😂';

export const SCENE_PRESETS: ScenePreset[] = [
  {
    id: 'hyena-comedy-vertical',
    title: 'Spotted Hyena Stand-Up',
    subtitle: '9:16 Vertical · Ethiopian Comedy · Lip-Synced Amharic',
    aspectRatio: '9:16',
    duration: '10s',
    resolution: '720p',
    dialogueLine: HYENA_AMHARIC_LINE,
    prompt:
      'Ultra-realistic, cinematic vertical 9:16 close-up video of a wild spotted hyena looking directly into the camera lens, wearing stylish matte-black sunglasses. The hyena behaves like a charismatic stand-up comedian with expressive eyebrows, subtle head tilts, natural ear twitches, and accurate mouth lip-synchronization. In a funny Ethiopian comedy voice with a natural Ethiopian Amharic accent, the hyena speaks directly to the viewer: "ሰው ሁሉ እኔን ይስቅብኛል፤ ግን እኔ ስቄ ስጀምር ሁሉም ይፈራል!" and breaks into a mischievous, infectious comedic grin at the end. Warm golden-hour savannah rim light, shallow depth of field, crisp fur detail, natural wildlife documentary texture, social-reel framing.',
    useAttachedImage: false,
  },
  {
    id: 'animate-attached-photo',
    title: 'Animate Attached Photo',
    subtitle: '9:16 Vertical · Image-to-Video · Character Reaction',
    aspectRatio: '9:16',
    duration: '8s',
    resolution: '720p',
    dialogueLine: 'የጅብ ጽሁፍ፣ አንሳ አንተር ነው ያለው!',
    prompt:
      'Animate this exact photo into a realistic, funny cinematic 9:16 clip. The chimpanzee in the red hoodie and black sunglasses lowers the paper slightly, glances over the top of the sunglasses directly at the camera with deadpan comedic timing, scratches his head thoughtfully, and speaks in a funny Ethiopian Amharic comedy voice with crisp lip-sync: "የጅብ ጽሁፍ፣ አንሳ አንተር ነው ያለው!" Subtle natural camera handheld motion, sunlit outdoor bokeh, lifelike fur and fabric movement.',
    useAttachedImage: true,
  },
  {
    id: 'hyena-widescreen-cinema',
    title: 'Savannah Cinema Cut',
    subtitle: '16:9 Landscape · Widescreen Comedy Monologue',
    aspectRatio: '16:9',
    duration: '10s',
    resolution: '1080p',
    dialogueLine: HYENA_AMHARIC_LINE,
    prompt:
      'Cinematic 16:9 anamorphic medium close-up of a wild spotted hyena wearing sleek black sunglasses against a warm Ethiopian highland dusk backdrop. Looking straight into the camera like a seasoned late-night comedian, the hyena delivers the Amharic punchline in a witty Ethiopian accent with accurate lip sync and comedic facial expressions: "ሰው ሁሉ እኔን ይስቅብኛል፤ ግን እኔ ስቄ ስጀምር ሁሉም ይፈራል!" Rich film grain, dramatic key light, realistic animal motion.',
    useAttachedImage: false,
  },
];
