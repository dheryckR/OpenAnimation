package com.openanimation.studio.model

import android.graphics.Bitmap
import java.util.UUID

enum class AppMode { Storyboard, Animation, Rigging, Compositing, Pipeline }
enum class ToolKind { Brush, Eraser, Line, Rect, Ellipse }

data class Panel(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val durationFrames: Int = 12,
    val notes: String = "",
    val bitmap: Bitmap? = null
)

data class Scene(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val panels: List<Panel>,
    val activePanelId: String
)

data class StoryboardState(
    val scenes: List<Scene>,
    val activeSceneId: String
)

data class Frame(
    val id: String = UUID.randomUUID().toString(),
    val index: Int,
    val bitmap: Bitmap? = null
)

data class AnimLayer(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val visible: Boolean = true,
    val frames: List<Frame>
)

data class AnimationState(
    val fps: Int = 12,
    val currentFrame: Int = 0,
    val layers: List<AnimLayer>,
    val activeLayerId: String
)

data class Bone(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val parentId: String? = null,
    val x: Float = 0.5f,
    val y: Float = 0.5f,
    val group: String = "body"
)

data class RigState(
    val bones: List<Bone>,
    val selectedBoneId: String? = null,
    val generated: List<Bone>? = null,
    val turnarounds: List<TurnaroundFrame> = emptyList()
)

data class TurnaroundFrame(val angle: Int, val bitmap: Bitmap, val bones: List<Bone>)

data class EffectItem(val id: String, val name: String, val enabled: Boolean, val value: Float)

data class CompositingState(
    val effects: List<EffectItem> = listOf(
        EffectItem("blur", "Blur", false, 0f),
        EffectItem("bright", "Brightness", true, 100f),
        EffectItem("contrast", "Contrast", true, 100f),
    )
)

data class PipelineState(
    val projectName: String = "Untitled Project",
    val author: String = "",
    val exportFormat: String = "PNG Sequence"
)

data class ChatMessage(val id: String = UUID.randomUUID().toString(), val role: String, val text: String, val at: String)

data class AiState(
    val busy: Boolean = false,
    val status: String = "Ready",
    val styleName: String = "Original style",
    val showOverlay: Boolean = true,
    val turnAngle: Int = 0,
    val selectedTurnaround: Int = 0,
    val report: String = ""
)
