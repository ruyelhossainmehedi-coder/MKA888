interface SchoolCrestProps {
  className?: string;
  inverted?: boolean;
}

const OFFICIAL_LOGO_PATH = `${import.meta.env.BASE_URL}assets/aistudio/Gemini_Generated_Image_40b2d9bf.jpeg`;

/**
 * Official emblem of Mishira Khatun Academy (মিছিরা খাতুন একাডেমী).
 * Uses the attached institutional logo image across header, footer, hero,
 * login portal, and printable Bengali PDF marksheets.
 */
export function SchoolCrest({ className = 'w-10 h-10', inverted = false }: SchoolCrestProps) {
  return (
    <img
      src={OFFICIAL_LOGO_PATH}
      alt="মিছিরা খাতুন একাডেমী লোগো"
      className={`${className} rounded-full object-contain bg-white shrink-0 ${
        inverted ? 'ring-2 ring-white/30 p-0.5' : 'ring-1 ring-[#DCE5DF] p-0.5'
      }`}
      loading="eager"
    />
  );
}
