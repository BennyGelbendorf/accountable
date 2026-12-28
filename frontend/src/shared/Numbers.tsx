const NUMBER = /(\$?\d+(?:[.,]\d+)*%?)/;

/** Text such as "$500 in 7 deals", with its numbers in the font for figures and its words left alone. */
export const Numbers = ({ text }: { text: string }) =>
  // Splitting on a group keeps what it matched, so every second part is a number.
  text.split(NUMBER).map((part, index) =>
    index % 2 ? (
      <span key={index} className="num">
        {part}
      </span>
    ) : (
      part
    ),
  );
