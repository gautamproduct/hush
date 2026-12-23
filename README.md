# Hush

Private document translation and PDF tools that run entirely in the browser.

Live site: https://gautamproduct.github.io/hush/

- `src/` holds the source. `npm install && npm run build` writes the site to `docs/`. GitHub Actions does the same on every push and publishes it.
- `src/tools.js` is the PDF tool list, `src/docs.js` handles document translation, `src/content.js` holds page text.
- Translation: OPUS-MT (University of Helsinki) and M2M100 (Meta) through Transformers.js, plus IndicTrans2 (AI4Bharat, MIT; ONNX export by hari31416) for Indian languages. Text recognition: Tesseract.js. PDFs: pdf.js and pdf-lib.
