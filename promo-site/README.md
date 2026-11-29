# MindBraid 产品宣传页 (`promo-site/`)

[在线访问已部署版本](https://soren-ac.github.io/MindBraid/)。

本目录包含零依赖的静态双语宣传页（默认简体中文，支持一键切换 `中 / EN` 与 `和纸 / 墨砚` 外观，内建交互式 SVG 导图工坊、实机画廊与 8 种结构图谱）。

## 本地预览

在仓库根目录执行与 GitHub Actions 发布脚本一致的目录拼装后启动静态服务：

```sh
preview_dir=$(mktemp -d)
cp promo-site/index.html promo-site/style.css "$preview_dir/"
ln -s "$PWD/assets" "$preview_dir/assets"
python3 -m http.server 4173 --bind 127.0.0.1 --directory "$preview_dir"
```

访问 `http://127.0.0.1:4173/`。所有产品截图由 `.github/workflows/deploy-promo-site.yml` 从 `assets/readme/` 打包部署。
