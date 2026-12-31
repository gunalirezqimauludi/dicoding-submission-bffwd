const webpack = require("webpack");
const fs = require("fs");
const path = require("path");

// Pengganti html-webpack-plugin: rantai dependensinya (html-minifier-terser
// tanpa versi perbaikan, pretty-error/renderkid lama) menyisakan alert.
// Plugin kecil ini melakukan hal yang sama untuk template statis ini:
// menyisipkan favicon + bundle.js, dan meminifikasi HTML di production
// memakai html-minifier (ESM, dimuat via dynamic import).
class HtmlTemplatePlugin {
  constructor({ template, favicon, filename }) {
    this.template = path.resolve(__dirname, template);
    this.favicon = path.resolve(__dirname, favicon);
    this.filename = filename;
  }

  apply(compiler) {
    const pluginName = "HtmlTemplatePlugin";
    compiler.hooks.thisCompilation.tap(pluginName, (compilation) => {
      compilation.fileDependencies.add(this.template);
      compilation.fileDependencies.add(this.favicon);
      compilation.hooks.processAssets.tapPromise(
        {
          name: pluginName,
          stage: webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONS
        },
        async () => {
          const bundleFilename = compiler.options.output.filename;
          const faviconFilename = path.basename(this.favicon);
          let html = await fs.promises.readFile(this.template, "utf8");
          const tags =
            `<link rel="icon" href="${faviconFilename}">` +
            `<script defer src="${bundleFilename}"></script>`;
          html = html.includes("</head>")
            ? html.replace("</head>", `${tags}</head>`)
            : `${tags}${html}`;
          if (compiler.options.mode === "production") {
            const { minify } = await import("html-minifier");
            html = await minify(html, {
              collapseWhitespace: true,
              keepClosingSlash: true,
              removeComments: true,
              removeRedundantAttributes: true,
              removeScriptTypeAttributes: true,
              removeStyleLinkTypeAttributes: true,
              useShortDoctype: true
            });
          }
          compilation.emitAsset(
            this.filename,
            new webpack.sources.RawSource(html)
          );
          compilation.emitAsset(
            faviconFilename,
            new webpack.sources.RawSource(
              await fs.promises.readFile(this.favicon)
            )
          );
        }
      );
    });
  }
}

module.exports = {
  entry: [
    "./src/app.js",
    "font-awesome/scss/font-awesome.scss"
  ],
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "bundle.js"
  },
  module: {
    rules: [
      {
        test: /\.scss$/,
        use: [
          'style-loader',
          'css-loader',
          {
            loader: 'postcss-loader',
            options: {
              postcssOptions: {
                plugins: ['autoprefixer']
              }
            }
          },
          {
            loader: 'sass-loader',
            options: {
              implementation: require('sass')
            }
          }
        ]
      },
      {
        test: /\.css$/,
        use: [
          'style-loader',
          'css-loader',
          {
            loader: 'postcss-loader',
            options: {
              postcssOptions: {
                plugins: ['autoprefixer']
              }
            }
          }
        ]
      },
      {
        test: /\.(woff|woff2|eot|ttf)$/i,
        type: 'asset',
        parser: {
          dataUrlCondition: {
            maxSize: 1024
          }
        },
        generator: {
          filename: 'assets/fonts/[name][ext]'
        }
      },
      {
        test: /\.(jpe?g|png|gif|svg)$/i,
        type: 'asset/resource',
        generator: {
          filename: 'assets/images/[name][ext]'
        }
      }
    ],
  },
  plugins: [
    new HtmlTemplatePlugin({
      favicon: "./src/assets/images/favicon.png",
      template: "./src/index.html",
      filename: "index.html"
    }),
    new webpack.ProvidePlugin({
      $: 'jquery',
      jQuery: 'jquery'
    }),
  ],
};
