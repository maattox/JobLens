import { describe, expect, it } from "vitest";
import { blockToText, htmlToPlainText } from "./richText";

describe("htmlToPlainText", () => {
  it("keeps spaces around inline tags", () => {
    expect(htmlToPlainText("<p>an <b>Entry </b>role in<b> Olympia</b>.</p>")).toBe(
      "an Entry role in Olympia."
    );
  });

  it("separates paragraphs, headings, and lists", () => {
    expect(
      htmlToPlainText(
        "<h2>Duties</h2><p>Do this:</p><ul><li>One</li><li><p>Two</p></li></ul><p>Done</p>"
      )
    ).toBe("Duties\n\nDo this:\n\n- One\n- Two\n\nDone");
  });

  it("indents nested lists and numbers ordered ones", () => {
    expect(
      htmlToPlainText("<ol><li>A<ul><li>a1</li><li>a2</li></ul></li><li>B</li></ol>")
    ).toBe("1. A\n  - a1\n  - a2\n2. B");
  });

  it("treats div lines as lines and an empty div as a blank line", () => {
    expect(
      htmlToPlainText("<div>A</div><div>B<br></div><div><br></div><div>C</div>")
    ).toBe("A\nB\n\nC");
  });

  it("keeps line breaks in text that has no markup", () => {
    expect(htmlToPlainText("First\nSecond\n\n\nThird")).toBe(
      "First\nSecond\n\nThird"
    );
  });

  it("decodes markup that was escaped twice", () => {
    expect(htmlToPlainText("&lt;p&gt;One&lt;/p&gt;&lt;p&gt;Two&lt;/p&gt;")).toBe(
      "One\n\nTwo"
    );
  });
});

describe("blockToText", () => {
  it("drops buttons and scripts, and marks emphasis only in markdown", () => {
    const root = document.createElement("div");
    root.innerHTML =
      "<p>Pay is <strong>good </strong>here</p><button>Show more</button><script>x()</script>";
    expect(blockToText(root, true)).toBe("Pay is good here");
    expect(blockToText(root, false)).toBe("Pay is **good** here");
  });
});
