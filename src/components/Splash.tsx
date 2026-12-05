import { Spinner } from "./ui.tsx";

export function Splash() {
  return (
    <div className="splash">
      <img className="brand__mark brand__mark--large brand__mark--img" src="/mbd-logo.png" alt="" />
      <Spinner size={20} />
    </div>
  );
}
