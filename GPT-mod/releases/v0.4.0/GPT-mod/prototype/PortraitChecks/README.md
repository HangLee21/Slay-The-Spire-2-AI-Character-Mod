# 留白的状态和诅咒卡面

**关闭方法**　在实际加载的 Liubai.dll 旁新建空文件 `disable-ailment-portraits.txt`，重启游戏。要恢复显示，移走该文件再重启。启动进程前设置 `LIUBAI_DISABLE_AILMENT_PORTRAITS=1` 也可停用。两种开关均只管这组附加卡图。

本机 v0.115.0 的 ModManager.TryLoadMod 使用 AssemblyLoadContext.LoadFromAssemblyPath。开关跟随实际 DLL 目录。现有 Entry.Initialize 的 Harmony PatchAll 自动注册两个入口，无须再注册。开关关闭、加载位置不可用或发现任一目标签名不符时，跳过这组补丁。

## 显示范围

仅处理进行中的本局、实际属于本机留白的可见原版模型。范围包括状态牌池 13 种、诅咒牌池 18 种和知识恶魔相关的 5 种状态选项。后者在游戏选牌时已有归属。选择画面、手牌、牌堆和放大检视可以生效。无主预览、图鉴、锁定或未见牌、队友、其他角色、同名模组牌和弃用占位牌保留原样。

贴图由 PCK 提供，手牌图放在 `res://Liubai/art/ailments-small/`，检视图放在 `res://Liubai/art/ailments/`，文件名为原版类名加 .png。凋萎是特例，根据原版当前图使用 Wither1.png、Wither2.png、Wither3.png，第三档包括后续强化。共 36 个模型、38 幅图。偏离 25∶19 的原稿以 AtlasTexture 的居中区域显示，源文件保持原样。

## 接入依据

- NCard.UpdatePortrait() 由 Reload 和 UpdateVisuals 调用。原版非先古牌写入 %Portrait。后置检查通过后调用公开的 SetPortraitTexture(Texture2D)，让游戏同步更新模糊采样参数。框、感染的原生覆盖层和模型数据保持不变。
- NInspectCardScreen.UpdateCardDisplay() 赋给复用的 NCard 一个模型副本，再更新可视内容和单独设置 BigPortrait。SetPortraitTexture 的前置补丁只在原始参数和当前画面均可信时替换纹理参数，不跳过原方法。
- 对标准小图核对预期路径和 AtlasManager.GetSprite 缓存实例。图集对象没有路径时仍须与当前牌对应的原生实例完全相同。独立大图核对默认 PNG 和 ResourceLoader.GetCachedRef。悲伤遵照 AtlasResourceLoader 的 beta PNG 回落规则。外来路径、缓存不符、来源不明或缺图时让出。
- 不修补 CardModel 的 Portrait、PortraitPath 或 BigPortrait。若其他模组直接在原生路径和同一资源实例上改像素，仅靠这些接口无法区分，可用上述开关。缺图或资料不全时，功能退回原版显示。

## 在临时目录复算

从仓库根目录在 PowerShell 中执行，使用 .NET 8。测试项目直接编译正式 AilmentPortraits.cs，契约替身只提供被调用的模型、界面与资源缓存接口。

```powershell
$out = Join-Path ([IO.Path]::GetTempPath()) ("Liubai-portrait-" + [guid]::NewGuid().ToString("N"))
dotnet build GPT-mod/prototype/PortraitChecks/PortraitChecks.csproj --configuration Release --artifacts-path $out
if ($LASTEXITCODE -eq 0) {
    dotnet (Join-Path $out 'bin/PortraitChecks/release/PortraitChecks.dll')
}
```

覆盖补丁签名、两种启动开关、36 个模型、38 幅图、同一实例切换凋萎档位、外来皮肤、空路径和失效缓存、缺失素材与异常恢复。该测试不加载游戏或真实资源，不验证 Harmony 运行时安装、Godot 实际渲染、PCK 导入结果或其他模组的运行先后。

## 独立引擎验证

[场景测试](Render/check.py)用本机 Godot .NET 4.5.1 和正式 PCK 复验 38 张宽 325 的手牌图与 38 张宽 1000 的检视图。仅检视时请求大图，缺少小图时可退回对应大图。运行命令时把 $engine 和 $pack 指向 Godot .NET 可执行文件和待测 Liubai.pck。

~~~powershell
python -B GPT-mod/prototype/PortraitChecks/Render/check.py --godot $engine --pck $pack
python -B GPT-mod/prototype/PortraitChecks/Render/check.py --godot $engine --pck $pack --renderer forward_plus
~~~

独立编译并从路径装载换图模块，以同目录的临时空文件验证开关。使用真实 TextureRect、AtlasTexture、ResourceLoader 和 SubViewport，检查各画幅居中、显示非空、大小图切换、外来贴图与队友让位。运行结束输出画册预览的临时路径。游戏类与原图缓存由测试替身提供，回调通过委托绑定。只加载项目自己的美术和 Godot 库，不接入游戏、Harmony 调度和实际联机。
