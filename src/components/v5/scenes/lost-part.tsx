"use client";

/** Stands where a page's model would, when its file never arrived: a dropped connection, or a newer version of the site. */
export function LostPart() {
  return (
    <div className="my-12 flex flex-col items-start gap-4" role="status">
      <p>The model on this page didn’t load. Everything else is here.</p>
      <button type="button" className="dk-btn" onClick={() => location.reload()}>
        Load the page again
      </button>
    </div>
  );
}
