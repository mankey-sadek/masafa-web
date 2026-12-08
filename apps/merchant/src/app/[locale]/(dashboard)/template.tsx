/** يعاد تركيبه مع كل تنقل: دخول الشاشة 360ms (motion-guide §2.1). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="ms-screen-enter">{children}</div>;
}
