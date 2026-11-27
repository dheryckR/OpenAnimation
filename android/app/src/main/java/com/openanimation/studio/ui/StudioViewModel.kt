package com.openanimation.studio.ui

import android.graphics.Bitmap
import androidx.compose.runtime.*
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.openanimation.studio.ai.AiEngine
import com.openanimation.studio.model.*
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.*

class StudioViewModel : ViewModel() {
    var mode by mutableStateOf(AppMode.Storyboard)
    var tool by mutableStateOf(ToolKind.Brush)
    var brushSize by mutableFloatStateOf(8f)
    var brushColor by mutableLongStateOf(0xFF1B2430)
    var onionSkin by mutableStateOf(true)
    var isPlaying by mutableStateOf(false)

    var storyboard by mutableStateOf(defaultStoryboard())
    var animation by mutableStateOf(defaultAnimation())
    var rig by mutableStateOf(defaultRig())
    var comp by mutableStateOf(CompositingState())
    var pipeline by mutableStateOf(PipelineState())
    var ai by mutableStateOf(AiState())
    var chatMessages = mutableStateListOf(
        ChatMessage(role="assistant", text="Hi! I can analyze sketches, enhance characters, generate rigs, create 360° turnarounds, and assist animation. Type 'help'.", at=now())
    )

    private var playJob: Job? = null
    private fun now(): String = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())

    fun activeScene(): Scene = storyboard.scenes.first { it.id == storyboard.activeSceneId }
    fun activePanel(): Panel = activeScene().panels.first { it.id == activeScene().activePanelId }
    fun activeLayer(): AnimLayer = animation.layers.first { it.id == animation.activeLayerId }
    fun activeFrame(): Frame? = activeLayer().frames.firstOrNull { it.index == animation.currentFrame }

    fun activeBitmap(): Bitmap? = if (mode == AppMode.Animation) activeFrame()?.bitmap else activePanel().bitmap

    fun updateActiveBitmap(bitmap: Bitmap?) {
        if (mode == AppMode.Animation) {
            val layer = activeLayer()
            val frames = layer.frames.toMutableList()
            val idx = frames.indexOfFirst { it.index == animation.currentFrame }
            if (idx >= 0) frames[idx] = frames[idx].copy(bitmap = bitmap) else frames += Frame(index = animation.currentFrame, bitmap = bitmap)
            animation = animation.copy(layers = animation.layers.map { if (it.id == layer.id) it.copy(frames = frames.sortedBy { f -> f.index }) else it })
        } else {
            val sc = activeScene()
            storyboard = storyboard.copy(scenes = storyboard.scenes.map { s ->
                if (s.id != sc.id) s else s.copy(panels = s.panels.map { p -> if (p.id == sc.activePanelId) p.copy(bitmap = bitmap) else p })
            })
        }
    }

    fun addScene() { val p = Panel(name="Panel 1"); val sc = Scene(name="Scene ${storyboard.scenes.size+1}", panels=listOf(p), activePanelId=p.id); storyboard = storyboard.copy(scenes = storyboard.scenes + sc, activeSceneId=sc.id) }
    fun selectScene(id:String){ storyboard = storyboard.copy(activeSceneId=id) }
    fun addPanel() { val sc=activeScene(); val p=Panel(name="Panel ${sc.panels.size+1}"); storyboard = storyboard.copy(scenes=storyboard.scenes.map{ if(it.id==sc.id) it.copy(panels=it.panels+p, activePanelId=p.id) else it }) }
    fun selectPanel(id:String){ val sc=activeScene(); storyboard=storyboard.copy(scenes=storyboard.scenes.map{ if(it.id==sc.id) it.copy(activePanelId=id) else it }) }
    fun deletePanel(id:String){ val sc=activeScene(); if(sc.panels.size<=1){ val p=Panel(name="Panel 1"); storyboard=storyboard.copy(scenes=storyboard.scenes.map{ if(it.id==sc.id) it.copy(panels=listOf(p), activePanelId=p.id) else it }); return }
        val idx=sc.panels.indexOfFirst{it.id==id}; val panels=sc.panels.filterNot{it.id==id}; val active = if(sc.activePanelId==id) panels[(idx-1).coerceAtLeast(0)].id else sc.activePanelId
        storyboard=storyboard.copy(scenes=storyboard.scenes.map{ if(it.id==sc.id) it.copy(panels=panels, activePanelId=active) else it })
    }

    fun addLayer(){ val l=AnimLayer(name="Layer ${animation.layers.size+1}", frames=listOf(Frame(index=animation.currentFrame))); animation=animation.copy(layers=animation.layers+l, activeLayerId=l.id) }
    fun setFrame(i:Int){ animation=animation.copy(currentFrame=i.coerceAtLeast(0)) }
    fun addFrame(){ animation=animation.copy(currentFrame=animation.currentFrame+1) }

    fun togglePlay() {
        if (isPlaying) { playJob?.cancel(); playJob = null; isPlaying = false; return }
        isPlaying = true
        playJob = viewModelScope.launch {
            if (mode == AppMode.Animation) {
                val maxFrame = animation.layers.flatMap { it.frames }.maxOfOrNull { it.index } ?: 0
                var f = 0
                while (isPlaying) {
                    animation = animation.copy(currentFrame = f)
                    delay((1000L / animation.fps.coerceAtLeast(1)).coerceAtLeast(33L))
                    f = if (f >= maxFrame) 0 else f + 1
                }
            } else {
                val sc = activeScene()
                var i = 0
                while (isPlaying) {
                    val panels = activeScene().panels
                    if (panels.isNotEmpty()) {
                        val p = panels[i % panels.size]
                        storyboard = storyboard.copy(scenes = storyboard.scenes.map { s -> if (s.id == sc.id) s.copy(activePanelId = p.id) else s })
                        i++
                    }
                    delay(700)
                }
            }
        }
    }

    fun pushChat(role:String,text:String){ chatMessages += ChatMessage(role=role,text=text,at=now()) }

    private fun runAi(name:String, block:()->String){ ai=ai.copy(busy=true,status="$name..."); try { val msg=block(); ai=ai.copy(busy=false,status="$name complete") ; pushChat("assistant",msg) } catch(e:Exception){ ai=ai.copy(busy=false,status="$name failed"); pushChat("assistant","$name failed: ${e.message}") } }

    fun aiAnalyze() = runAi("Analyze sketch") {
        val r = AiEngine.analyze(activeBitmap())
        ai = ai.copy(report = if(r.empty) "Empty: true" else "Coverage ${(r.coverage*100).format2()}% Bounds ${((r.bounds?.width() ?: 0f)*100).toInt()}%x${((r.bounds?.height() ?: 0f)*100).toInt()}%")
        if (r.empty) "I analyzed the canvas but found no sketch strokes yet." else "Sketch analyzed: coverage ${(r.coverage*100).format2()}%, bounds ${((r.bounds!!.width())*100).toInt()}% x ${((r.bounds.height())*100).toInt()}%."
    }
    fun aiEnhance() = runAi("Enhance character") { val src=activeBitmap() ?: return@runAi "There is no drawing to enhance."; updateActiveBitmap(AiEngine.enhance(src)); "Character enhanced while preserving your style." }
    fun aiGenerateRig() = runAi("Generate rig") { val bones=AiEngine.generateRig(activeBitmap(), ai.styleName, ai.turnAngle); rig=rig.copy(generated=bones, selectedBoneId=bones.firstOrNull()?.id); "Rig generated with ${bones.size} bones in \"${ai.styleName}\"." }
    fun aiTurnaround() = runAi("Generate 360 turnaround") {
        val base = rig.generated ?: AiEngine.generateRig(activeBitmap(), ai.styleName, 0)
        val frames = AiEngine.turnaround(activeBitmap(), base, ai.styleName)
        rig = rig.copy(generated=base, turnarounds=frames)
        ai = ai.copy(selectedTurnaround=0, turnAngle=0)
        "360° turnaround generated (${frames.size} views)."
    }
    fun aiAssist() = runAi("Animation assist") {
        if (mode == AppMode.Animation) "Animation assist reviewed ${activeLayer().frames.size} frame(s). Inbetween suggestions are ready."
        else "Storyboard assist reviewed ${activeScene().panels.size} panel(s) for timing and flow."
    }

    fun handleChat(textRaw:String) {
        val text=textRaw.trim(); if(text.isEmpty()||ai.busy) return
        pushChat("user", text)
        val t=text.lowercase()
        when {
            listOf("help","what can you do").any{t.contains(it)} -> pushChat("assistant","I can: analyze sketch, enhance character, generate rig, generate 360° turnaround, assist animation, switch modes, and set style with 'style ...'.")
            t.startsWith("style ") -> { val s=text.removePrefix("style ").trim().ifEmpty{"Original style"}; ai=ai.copy(styleName=s); pushChat("assistant","Style set to \"$s\".") }
            t.contains("storyboard") -> { mode=AppMode.Storyboard; pushChat("assistant","Switched to Storyboard mode.") }
            t.contains("animation mode") || t=="animation" -> { mode=AppMode.Animation; pushChat("assistant","Switched to Animation mode.") }
            t.contains("rigging") || t.contains("rig mode") -> { mode=AppMode.Rigging; pushChat("assistant","Switched to Rigging mode.") }
            t.contains("360") || t.contains("turnaround") -> aiTurnaround()
            t.contains("enhance") || t.contains("improve") || t.contains("refine") -> aiEnhance()
            t.contains("rig") || t.contains("skeleton") -> aiGenerateRig()
            t.contains("analyz") || t.contains("scan") -> aiAnalyze()
            t.contains("animate") || t.contains("assist") || t.contains("inbetween") -> aiAssist()
            t.contains("play") || t.contains("stop") -> { togglePlay(); pushChat("assistant", if(isPlaying) "Playback started." else "Playback stopped.") }
            else -> pushChat("assistant","Try: analyze sketch, enhance character, generate rig, generate 360 turnaround, or assist animation.")
        }
    }

    private fun Float.format2(): String = String.format(Locale.US, "%.2f", this)
}
