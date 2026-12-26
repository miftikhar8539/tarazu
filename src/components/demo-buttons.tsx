import { openDemo } from "@/app/login/actions";
import { Submit } from "./form";

export function DemoButtons() {
  return (
    <form action={openDemo} className="acts">
      <Submit className="btn red" name="as" value="owner">Open as owner</Submit>
      <Submit className="btn light" name="as" value="staff">Open as staff</Submit>
    </form>
  );
}
