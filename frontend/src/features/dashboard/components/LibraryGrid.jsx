import Notecard from "../../items/components/Notecard";

export default function LibraryGrid({ items }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Notecard items={items} />
    </div>
  );
}
