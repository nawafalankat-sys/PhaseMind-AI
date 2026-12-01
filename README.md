# N.A. – PhaseMind AI (Netlify package)

## Deploy
1. Upload/replace the contents of this package in the GitHub repository root, preserving the `public` and `netlify/functions` folders.
2. In Netlify, import the GitHub repository. `netlify.toml` configures the publish directory and functions.
3. In Netlify Site configuration / Environment variables, add `GEMINI_API_KEY` and optionally `OPENAI_API_KEY`.
4. Deploy.

Do not commit `.env` or API keys. Rotate any API key that has been pasted into chats or screenshots.
The app accepts JPG/PNG/WEBP images up to 4 MB to fit serverless request limits.
The Fe-C graphic on the landing page is an illustrative decorative sketch, not validated thermodynamic data.
Model names are configurable through `GEMINI_MODEL` and `OPENAI_MODEL`; set them to model IDs enabled for your API accounts.
