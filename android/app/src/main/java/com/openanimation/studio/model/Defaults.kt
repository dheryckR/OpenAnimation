package com.openanimation.studio.model

fun defaultStoryboard(): StoryboardState {
    val panel = Panel(name = "Panel 1")
    val scene = Scene(name = "Scene 1", panels = listOf(panel), activePanelId = panel.id)
    return StoryboardState(scenes = listOf(scene), activeSceneId = scene.id)
}

fun defaultAnimation(): AnimationState {
    val sketch = AnimLayer(name = "Sketch", frames = listOf(Frame(index = 0)))
    val ink = AnimLayer(name = "Ink", frames = listOf(Frame(index = 0)))
    return AnimationState(layers = listOf(sketch, ink), activeLayerId = ink.id)
}

fun defaultRig(): RigState {
    val root = Bone(name = "Root", x = 0.5f, y = 0.95f, group = "core")
    val hips = Bone(name = "Hips", parentId = root.id, x = 0.5f, y = 0.62f, group = "core")
    val spine = Bone(name = "Spine", parentId = hips.id, x = 0.5f, y = 0.5f, group = "core")
    val chest = Bone(name = "Chest", parentId = spine.id, x = 0.5f, y = 0.38f, group = "core")
    return RigState(bones = listOf(root, hips, spine, chest), selectedBoneId = chest.id)
}
