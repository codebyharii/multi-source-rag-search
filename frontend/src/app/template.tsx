/** Re-mounts on navigation, which replays the fade. Opacity only, so fixed and sticky children still work. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
