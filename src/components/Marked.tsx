/** 例文の〈 〉で囲んだ語を目立たせる */
export default function Marked({ text }: { text: string }) {
  return (
    <>
      {text.split(/〈(.*?)〉/).map((t, i) =>
        i % 2 ? (
          <b key={i} className="rounded-sm bg-ai-soft px-0.5 font-bold text-ai">
            {t}
          </b>
        ) : (
          t
        ),
      )}
    </>
  );
}
