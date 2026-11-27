package com.openanimation.studio.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.openanimation.studio.model.AppMode
import com.openanimation.studio.model.ToolKind

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OpenAnimationApp(vm: StudioViewModel = viewModel()) {
    val dark = darkColorScheme(
        background = Color(0xFF0C1017), surface = Color(0xFF151B24), primary = Color(0xFF4B82E6),
        onBackground = Color(0xFFE6EDF5), onSurface = Color(0xFFE6EDF5)
    )
    var chatInput by remember { mutableStateOf("") }

    MaterialTheme(colorScheme = dark) {
        Scaffold(
            topBar = {
                TopAppBar(
                    title = { Column { Text("OpenAnimation Studio", fontWeight = FontWeight.Bold); Text("Android port + AI assist", style = MaterialTheme.typography.labelSmall) } },
                    actions = {
                        Button(onClick={ vm.togglePlay() }, modifier=Modifier.padding(end=8.dp)) { Text(if(vm.isPlaying) "Stop" else "Play") }
                        AppMode.entries.forEach { m ->
                            FilterChip(selected = vm.mode == m, onClick = { vm.mode = m }, label = { Text(m.name) }, modifier = Modifier.padding(end = 4.dp))
                        }
                    }
                )
            }
        ) { pad ->
            Row(Modifier.padding(pad).fillMaxSize().background(Color(0xFF0C1017)).padding(8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                // Left sidebar
                Column(Modifier.width(280.dp).fillMaxHeight().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    PanelBox("Tools") {
                        FlowRowTools(vm.tool) { vm.tool = it }
                        Text("Size: ${vm.brushSize.toInt()}px")
                        Slider(vm.brushSize, { vm.brushSize = it }, valueRange = 1f..60f)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(0xFF1B2430, 0xFFE53935, 0xFF43A047, 0xFF1E88E5, 0xFFFDD835).forEach { c ->
                                Box(Modifier.size(28.dp).background(Color(c), RoundedCornerShape(6.dp)).border(if(vm.brushColor==c)2.dp else 1.dp, Color.White.copy(.4f), RoundedCornerShape(6.dp)).clickable{ vm.brushColor=c })
                            }
                        }
                    }
                    PanelBox("AI Assistant") {
                        OutlinedTextField(vm.ai.styleName, { vm.ai = vm.ai.copy(styleName = it) }, label = { Text("Style name") }, singleLine = true)
                        AiBtn("Analyze Sketch", vm.ai.busy) { vm.aiAnalyze() }
                        AiBtn("Enhance Character", vm.ai.busy) { vm.aiEnhance() }
                        AiBtn("Generate Rig", vm.ai.busy) { vm.aiGenerateRig() }
                        AiBtn("Generate 360°", vm.ai.busy) { vm.aiTurnaround() }
                        AiBtn("Animation Assist", vm.ai.busy) { vm.aiAssist() }
                        Text("Status: ${vm.ai.status}", style = MaterialTheme.typography.bodySmall, color = Color(0xFF97A7BB))
                    }
                    PanelBox("AI Chat") {
                        LazyColumn(Modifier.height(220.dp).fillMaxWidth().background(Color(0xFF101722), RoundedCornerShape(8.dp)).padding(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            items(vm.chatMessages) { m ->
                                Column(Modifier.fillMaxWidth().background(if(m.role=="user") Color(0xFF23364F) else Color(0xFF182231), RoundedCornerShape(8.dp)).padding(8.dp)) {
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) { Text(if(m.role=="user") "You" else "AI", style=MaterialTheme.typography.labelSmall, color=Color(0xFF97A7BB)); Text(m.at, style=MaterialTheme.typography.labelSmall, color=Color(0xFF97A7BB)) }
                                    Text(m.text, style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(chatInput, { chatInput = it }, modifier = Modifier.weight(1f), placeholder = { Text("Ask AI...") }, singleLine = true)
                            Button(onClick = { val t=chatInput; chatInput=""; vm.handleChat(t) }, enabled = !vm.ai.busy && chatInput.isNotBlank()) { Text("Send") }
                        }
                    }
                }

                // Center stage
                Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    PanelBox("Canvas - ${vm.mode.name}") {
                        DrawingCanvas(
                            bitmap = vm.activeBitmap(),
                            tool = vm.tool,
                            brushSize = vm.brushSize,
                            brushColor = vm.brushColor,
                            enabled = !vm.isPlaying,
                            onBitmapChanged = { vm.updateActiveBitmap(it) },
                            modifier = Modifier.fillMaxWidth()
                        )
                        Text(if (vm.isPlaying) "Playing..." else "Ready | ${vm.tool.name}", color = Color(0xFF97A7BB), style = MaterialTheme.typography.bodySmall)
                    }
                    PanelBox(if (vm.mode == AppMode.Animation) "Animation Timeline" else "Storyboard Timeline") {
                        if (vm.mode == AppMode.Animation) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick={vm.setFrame(vm.animation.currentFrame-1)}){Text("Prev")}
                                Button(onClick={vm.addFrame()}){Text("Add Frame")}
                                Button(onClick={vm.setFrame(vm.animation.currentFrame+1)}){Text("Next")}
                                Text("Frame ${vm.animation.currentFrame+1}  FPS ${vm.animation.fps}", modifier=Modifier.align(Alignment.CenterVertically))
                            }
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                items((0 until maxOf(24, vm.animation.currentFrame+8)).toList()) { i ->
                                    val selected = i==vm.animation.currentFrame
                                    Box(Modifier.size(44.dp).background(if(selected) Color(0xFF29466F) else Color(0xFF1B2430), RoundedCornerShape(8.dp)).border(1.dp, if(selected) Color(0xFF4D78B8) else Color(0xFF283548), RoundedCornerShape(8.dp)).clickable{ vm.setFrame(i) }, contentAlignment=Alignment.Center) { Text("${i+1}") }
                                }
                            }
                        } else {
                            Button(onClick={vm.addPanel()}){Text("Add Panel")}
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                itemsIndexed(vm.activeScene().panels) { idx, p ->
                                    val selected = p.id == vm.activeScene().activePanelId
                                    Column(Modifier.width(160.dp).background(Color(0xFF1B2430), RoundedCornerShape(10.dp)).border(1.dp, if(selected) Color(0xFF4D78B8) else Color(0xFF283548), RoundedCornerShape(10.dp)).clickable{ vm.selectPanel(p.id) }.padding(8.dp)) {
                                        Text("${idx+1}. ${p.name}", fontWeight = if(selected) FontWeight.Bold else FontWeight.Normal)
                                        Text("${p.durationFrames}f", style=MaterialTheme.typography.labelSmall, color=Color(0xFF97A7BB))
                                        TextButton(onClick={vm.deletePanel(p.id)}){Text("Delete")}
                                    }
                                }
                            }
                        }
                    }
                }

                // Right inspector
                Column(Modifier.width(260.dp).fillMaxHeight().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    PanelBox("Inspector") {
                        Text("Mode: ${vm.mode.name}")
                        when (vm.mode) {
                            AppMode.Animation -> { Text("Layer: ${vm.activeLayer().name}"); Text("Frame: ${vm.animation.currentFrame+1}") }
                            AppMode.Rigging -> { Text("Bones: ${(vm.rig.generated?:vm.rig.bones).size}"); Text("Turnarounds: ${vm.rig.turnarounds.size}") }
                            AppMode.Compositing -> vm.comp.effects.forEach { e -> Text("${e.name}: ${if(e.enabled) e.value.toInt() else "off"}") }
                            AppMode.Pipeline -> { OutlinedTextField(vm.pipeline.projectName, { vm.pipeline = vm.pipeline.copy(projectName=it)}, label={Text("Project")}, singleLine=true) }
                            else -> { val p=vm.activePanel(); OutlinedTextField(p.name, { n -> vm.storyboard = vm.storyboard.copy(scenes=vm.storyboard.scenes.map{s-> if(s.id!=vm.storyboard.activeSceneId)s else s.copy(panels=s.panels.map{pl-> if(pl.id==p.id) pl.copy(name=n) else pl})}) }, label={Text("Panel name")}, singleLine=true) }
                        }
                    }
                    PanelBox("AI Report") { Text(vm.ai.report.ifBlank { "No analysis yet." }, style=MaterialTheme.typography.bodySmall) }
                    if (vm.rig.turnarounds.isNotEmpty()) PanelBox("360° Turnaround") {
                        vm.rig.turnarounds.forEachIndexed { i, fr ->
                            Row(Modifier.fillMaxWidth().background(if(i==vm.ai.selectedTurnaround) Color(0xFF29466F) else Color.Transparent, RoundedCornerShape(6.dp)).clickable{ vm.ai = vm.ai.copy(selectedTurnaround=i, turnAngle=fr.angle); vm.rig=vm.rig.copy(generated=fr.bones) }.padding(6.dp), horizontalArrangement = Arrangement.SpaceBetween) { Text("${fr.angle}°"); Text(if(i==vm.ai.selectedTurnaround) "Selected" else "") }
                        }
                        Button(onClick={ val fr=vm.rig.turnarounds.getOrNull(vm.ai.selectedTurnaround) ?: return@Button; vm.updateActiveBitmap(fr.bitmap.copy(android.graphics.Bitmap.Config.ARGB_8888,true)); vm.pushChat("assistant","Applied ${fr.angle}° turnaround to canvas.") }) { Text("Apply Selected") }
                    }
                }
            }
        }
    }
}

@Composable private fun PanelBox(title: String, content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxWidth().background(Color(0xFF151B24), RoundedCornerShape(12.dp)).border(1.dp, Color(0xFF283548), RoundedCornerShape(12.dp)).padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, fontWeight = FontWeight.SemiBold)
        content()
    }
}

@Composable private fun FlowRowTools(selected: ToolKind, onSelect: (ToolKind)->Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        ToolKind.entries.toList().chunked(3).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                row.forEach { t -> FilterChip(selected = selected==t, onClick={onSelect(t)}, label={Text(t.name, maxLines=1)}) }
            }
        }
    }
}

@Composable private fun AiBtn(label:String, busy:Boolean, onClick:()->Unit) { Button(onClick=onClick, enabled=!busy, modifier=Modifier.fillMaxWidth()) { Text(label) } }
