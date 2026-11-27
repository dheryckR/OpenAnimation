package com.openanimation.studio.ui

import android.graphics.Bitmap
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.IntSize
import com.openanimation.studio.model.ToolKind
import kotlin.math.abs

@Composable
fun DrawingCanvas(
    bitmap: Bitmap?,
    tool: ToolKind,
    brushSize: Float,
    brushColor: Long,
    enabled: Boolean,
    onBitmapChanged: (Bitmap) -> Unit,
    modifier: Modifier = Modifier
) {
    var canvasSize by remember { mutableStateOf(IntSize.Zero) }
    val working = remember(bitmap?.generationId, canvasSize) {
        if (canvasSize.width == 0 || canvasSize.height == 0) null
        else {
            val bmp = Bitmap.createBitmap(canvasSize.width, canvasSize.height, Bitmap.Config.ARGB_8888)
            val c = android.graphics.Canvas(bmp)
            c.drawColor(android.graphics.Color.WHITE)
            bitmap?.let { c.drawBitmap(it, null, android.graphics.Rect(0,0,canvasSize.width,canvasSize.height), null) }
            bmp
        }
    }
    var version by remember { mutableIntStateOf(0) }
    var start by remember { mutableStateOf<Offset?>(null) }
    var current by remember { mutableStateOf<Offset?>(null) }
    var shapeSnapshot by remember { mutableStateOf<Bitmap?>(null) }

    fun commit() { working?.let { onBitmapChanged(it.copy(Bitmap.Config.ARGB_8888, true)); version++ } }

    Box(modifier = modifier.fillMaxWidth().aspectRatio(16f/9f).background(Color(0xFF10151D)).onSizeChanged { canvasSize = it }) {
        Canvas(
            modifier = Modifier.matchParentSize().pointerInput(enabled, tool, brushSize, brushColor, working) {
                if (!enabled || working == null) return@pointerInput
                detectDragGestures(
                    onDragStart = { offset ->
                        val c = android.graphics.Canvas(working)
                        start = offset; current = offset
                        if (tool == ToolKind.Brush || tool == ToolKind.Eraser) {
                            val p = paint(tool, brushSize, brushColor)
                            c.drawPoint(offset.x, offset.y, p)
                            version++
                        } else {
                            shapeSnapshot = working.copy(Bitmap.Config.ARGB_8888, true)
                        }
                    },
                    onDrag = { change, _ ->
                        val c = android.graphics.Canvas(working)
                        val p1 = start ?: return@detectDragGestures
                        val p2 = change.position
                        if (tool == ToolKind.Brush || tool == ToolKind.Eraser) {
                            c.drawLine((current?:p1).x, (current?:p1).y, p2.x, p2.y, paint(tool, brushSize, brushColor))
                            current = p2; version++
                        } else {
                            shapeSnapshot?.let { snap ->
                                android.graphics.Canvas(working).drawBitmap(snap, 0f, 0f, null)
                            }
                            drawShape(c, tool, p1, p2, brushSize, brushColor)
                            current = p2; version++
                        }
                    },
                    onDragEnd = {
                        if (tool != ToolKind.Brush && tool != ToolKind.Eraser) {
                            val p1 = start; val p2 = current
                            if (p1 != null && p2 != null) drawShape(android.graphics.Canvas(working!!), tool, p1, p2, brushSize, brushColor)
                        }
                        shapeSnapshot?.recycle(); shapeSnapshot = null
                        start = null; current = null
                        commit()
                    },
                    onDragCancel = { shapeSnapshot?.recycle(); shapeSnapshot=null; start=null; current=null }
                )
            }
        ) {
            version // read state
            working?.let { bmp ->
                drawIntoCanvas { it.nativeCanvas.drawBitmap(bmp, 0f, 0f, null) }
            }
        }
    }
}

private fun paint(tool: ToolKind, size: Float, color: Long): Paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
    strokeWidth = if (tool == ToolKind.Eraser) size * 1.8f else size
    this.color = if (tool == ToolKind.Eraser) android.graphics.Color.TRANSPARENT else color.toInt()
    if (tool == ToolKind.Eraser) xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR)
}

private fun drawShape(c: android.graphics.Canvas, tool: ToolKind, a: Offset, b: Offset, size: Float, color: Long) {
    val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { style=Paint.Style.STROKE; strokeWidth=size; this.color=color.toInt() }
    when (tool) {
        ToolKind.Line -> c.drawLine(a.x,a.y,b.x,b.y,p)
        ToolKind.Rect -> c.drawRect(minOf(a.x,b.x), minOf(a.y,b.y), maxOf(a.x,b.x), maxOf(a.y,b.y), p)
        ToolKind.Ellipse -> c.drawOval(minOf(a.x,b.x), minOf(a.y,b.y), maxOf(a.x,b.x), maxOf(a.y,b.y), p)
        else -> {}
    }
}
