# MindBraid 中文产品宣传页

[查看已部署的产品页](https://soren-ac.github.io/MindBraid/)。

在仓库根目录准备与 GitHub Pages 路径一致的本地预览。

```sh
preview_dir=$(mktemp -d)
cp promo-site/index.html promo-site/style.css "$preview_dir/"
ln -s "$PWD/assets" "$preview_dir/assets"
python3 -m http.server 4173 --bind 127.0.0.1 --directory "$preview_dir"
```

访问 [本地预览](http://127.0.0.1:4173/)。新版产品截图位于
`assets/readme/`，社交媒体轮播图与配套文案位于
`assets/promo/graphic-campaign-zh/`。
