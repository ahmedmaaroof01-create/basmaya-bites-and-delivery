// Adapted from React Bits BlurText (https://reactbits.dev/text-animations/blur-text).
// Reduced to word-level motion so Arabic glyphs remain joined and SSR stays readable.
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

export function BlurText({ text }: { text: string }) {
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  return <span aria-label={text} className="inline-flex flex-wrap gap-x-2">
    {text.split(" ").map((word, index) => <motion.span
      key={`${word}-${index}`} aria-hidden="true" className="inline-block"
      initial={false}
      animate={ready && !reduced ? { filter: ["blur(6px)", "blur(0px)"], y: [8, 0], opacity: [0.5, 1] } : { filter: "blur(0px)", y: 0, opacity: 1 }}
      transition={{ duration: reduced ? 0 : 0.5, delay: reduced ? 0 : index * 0.07 }}
    >{word}</motion.span>)}
  </span>;
}
