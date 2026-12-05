import { Spinner } from "./ui.tsx";

export function Splash() {
  return (
    <div className="splash">
      <span className="brand__mark brand__mark--large">m</span>
      <Spinner size={20} />
    </div>
  );
}
