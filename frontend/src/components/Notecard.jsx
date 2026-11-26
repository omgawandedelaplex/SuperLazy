import React from "react";
import { items } from "../data/data";
import "remixicon/fonts/remixicon.css";

function Notecard() {
  let icons = {
    video: "ri-youtube-line",
    article: "ri-article-line",
    note: "ri-sticky-note-line",
  };
  return items.map((item, idx) => {
    return (
      <div className="">
        <div className="mt-6 w-73 h-71 border-gray-500 border-2  rounded-lg">
          <div
            style={{ backgroundColor: item.bg }}
            className={` flex justify-center items-center cursor-pointer h-32 border-b-2  rounded-lg border-gray-500`}
          >
            {icons[item.type] && (
            <a href="https://youtube.com">  <i
                className={` ${icons[item.type]} text-5xl`}
                style={{ color: item.color }}
              ></i></a>
            )}
          </div>
          <div className="p-4">
            <p className="font-semibold text-stone-500">{item.source}</p>
            <h2 className="font-bold">{item.title}</h2>
            <p className="text-stone-500">{item.summary}</p>
          </div>
        </div>
      </div>
    );
  });
}

export default Notecard;
