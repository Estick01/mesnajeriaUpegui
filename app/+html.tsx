import { ScrollViewStyleReset } from "expo-router/html";

/**
 * Global web document. Typography follows Apple's system stack (SF Pro on Apple devices)
 * and falls back to Inter, the closest open face, everywhere else.
 * `[dir]` targets react-native-web Text/TextInput nodes; icon fonts set font-family inline, so they are unaffected.
 */
const globalCss = `
html,body{margin:0;padding:0;background:#f5f5f7;color:#1d1d1f;}
*{box-sizing:border-box;}
html body,html body [dir]{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;}
html body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;font-feature-settings:"cv11","ss01";}
a{text-decoration:none;color:inherit;}
::selection{background:rgba(14,122,58,0.18);color:#1d1d1f;}
input,textarea{caret-color:#0e7a3a;}
input:focus,textarea:focus,select:focus{outline:none;border-color:#0e7a3a !important;box-shadow:0 0 0 4px rgba(14,122,58,0.14);}
[role="button"]:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid #0e7a3a;outline-offset:2px;border-radius:10px;}
*{scrollbar-width:thin;scrollbar-color:#d2d2d7 transparent;}
::-webkit-scrollbar{width:10px;height:10px;}
::-webkit-scrollbar-track{background:transparent;}
::-webkit-scrollbar-thumb{background:#d2d2d7;border-radius:999px;border:3px solid transparent;background-clip:content-box;}
::-webkit-scrollbar-thumb:hover{background:#b0b0b6;background-clip:content-box;}
@media (prefers-reduced-motion: reduce){*{animation-duration:0.01ms !important;transition-duration:0.01ms !important;}}
`;

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover"
        />
        <meta name="theme-color" content="#f5f5f7" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
        />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: globalCss }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
