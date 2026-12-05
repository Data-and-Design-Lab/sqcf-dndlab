import { MediaBrowser } from "../../_components/MediaBrowser";

export default function MediaPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Media library</h1>
        <p className="text-sm text-zinc-500">
          Images, videos (up to 1 GB) and PDFs stored on the SQCF server. Drag files anywhere on this page to upload into the open folder.
        </p>
      </div>
      <MediaBrowser />
    </div>
  );
}
