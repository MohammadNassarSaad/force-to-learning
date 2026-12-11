import Svg, { Path } from "react-native-svg";

interface BookmarkSvgIconProps {
  color: string;
  size?: number;
}

/** Lucide-style bookmark icon, replaces the emoji used for reader bookmarks. */
export function BookmarkSvgIcon({ color, size = 14 }: BookmarkSvgIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
