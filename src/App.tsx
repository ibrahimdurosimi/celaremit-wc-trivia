/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import TriviaApp from "./components/TriviaApp";

export default function App() {
  return (
    <div className="h-screen bg-[#002261] text-white font-sans overflow-hidden flex flex-col relative selection:bg-[#fe6766] selection:text-white">
      {/* Background World Cup Pattern Elements */}
      <div
        className="absolute top-0 left-0 w-full h-full opacity-20 pointer-events-none z-0"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 0%, #fe6766 0%, transparent 60%), radial-gradient(circle at 100% 100%, #fe6766 0%, transparent 50%)",
        }}
      ></div>
      <div
        className="absolute inset-0 z-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#ffffff 2px, transparent 2px)",
          backgroundSize: "60px 60px",
        }}
      ></div>

      <main className="relative z-10 flex-grow flex flex-col h-full overflow-y-auto px-4">
        <TriviaApp />
      </main>
    </div>
  );
}
