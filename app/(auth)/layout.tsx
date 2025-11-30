import { AppWindow, Asterisk } from "lucide-react";
import Logo from "./_components/logo";

function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid h-dvh md:grid-cols-[5fr_5fr]">
      <div className="relative grid w-full place-items-center bg-[#0f0f0f] text-white">
        {/* Diagonal Grid with Red/Blue Glow */}
        <div
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage: `repeating-linear-gradient(45deg, rgba(255, 140, 0, 0.12) 0, rgba(255, 140, 0, 0.12) 1px, transparent 1px, transparent 22px),repeating-linear-gradient(-45deg, rgba(255, 69, 0, 0.08) 0, rgba(255, 69, 0, 0.08) 1px, transparent 1px, transparent 22px) `,
            backgroundSize: "44px 44px",
          }}
        />
        <div className="flex w-md flex-col items-start">
          {/* <h1 className="py-5 text-4xl font-bold">Welcome back 🤝</h1> */}
          <div className="mb-6 flex items-center gap-3">
            <Logo />
            <h1 className="text-5xl font-bold">FeedHub</h1>
          </div>
          <div className="space-y-2 [font-family:var(--font-dancing-script)] text-6xl">
            <span className="block">Hello</span>
            <h1 className="flex items-center">
              Social feed! <span className="shake block">👋</span>
            </h1>
          </div>
          <p className="pt-10 text-sm">
            Connect, explore, and share your world.
            <span>
              Stay close to the people who matter, discover new stories, and be
              part of the conversation every day.
            </span>
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}

export default AuthLayout;
