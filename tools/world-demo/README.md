# 本地 Demo

先在仓库根目录安装依赖，再启动游戏的本地开发服务：

```bash
npm run dev -- --host 127.0.0.1 --port 4181
```

访问 `http://127.0.0.1:4181/`。在游戏主界面连续点击“POKé POCKET”标题 10 次即可开启调试模式，随后主界面将显示 Demo 世界入口；也可访问同一服务下的 `/tools/world-demo/`。Demo 菜单中可以返回游戏。

Demo 与游戏共享现有存档中的系统设置；场景及其交互事件不修改宝可梦或游戏进度。使用 WASD 移动、Z/C 旋转、空格跳跃、E 交互。Demo 不包含战斗或宝可梦。

示例事件可以通过 `window.pixelWorldDemo` 的 `on`、`emit` 和 `addInteractable` 注册和监听；这些是 Demo 事件，不会改变游戏存档。
