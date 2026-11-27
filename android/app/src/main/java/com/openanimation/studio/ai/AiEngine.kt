package com.openanimation.studio.ai

import android.graphics.*
import com.openanimation.studio.model.Bone
import com.openanimation.studio.model.TurnaroundFrame
import kotlin.math.*

object AiEngine {
    data class SketchReport(val empty: Boolean, val coverage: Float, val bounds: RectF?, val centerX: Float, val centerY: Float)

    fun analyze(bitmap: Bitmap?): SketchReport {
        if (bitmap == null) return SketchReport(true, 0f, null, 0.5f, 0.5f)
        val w = 320
        val h = max(1, (bitmap.height * (w.toFloat() / bitmap.width)).toInt())
        val scaled = Bitmap.createScaledBitmap(bitmap, w, h, true)
        var minX = w; var minY = h; var maxX = 0; var maxY = 0
        var count = 0; var sumX = 0f; var sumY = 0f
        val pixels = IntArray(w * h)
        scaled.getPixels(pixels, 0, w, 0, 0, w, h)
        for (y in 0 until h) for (x in 0 until w) {
            val c = pixels[y * w + x]
            val a = Color.alpha(c)
            val l = 0.2126f * Color.red(c) + 0.7152f * Color.green(c) + 0.0722f * Color.blue(c)
            if (a > 20 && l < 245f) {
                count++; sumX += x; sumY += y
                if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y
            }
        }
        if (scaled != bitmap) scaled.recycle()
        if (count == 0) return SketchReport(true, 0f, null, 0.5f, 0.5f)
        val bounds = RectF(minX.toFloat()/w, minY.toFloat()/h, (maxX+1).toFloat()/w, (maxY+1).toFloat()/h)
        return SketchReport(false, count.toFloat()/(w*h), bounds, sumX/count/w, sumY/count/h)
    }

    fun enhance(src: Bitmap): Bitmap {
        val w = src.width; val h = src.height
        val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val pixels = IntArray(w * h); src.getPixels(pixels, 0, w, 0, 0, w, h)
        val o = IntArray(w * h)
        fun lumAt(x:Int,y:Int):Float { val c=pixels[y.coerceIn(0,h-1)*w + x.coerceIn(0,w-1)]; return 0.2126f*Color.red(c)+0.7152f*Color.green(c)+0.0722f*Color.blue(c) }
        for (y in 0 until h) for (x in 0 until w) {
            val i = y*w+x; val c = pixels[i]
            val r=Color.red(c); val g=Color.green(c); val b=Color.blue(c); val a=Color.alpha(c)
            val l = 0.2126f*r + 0.7152f*g + 0.0722f*b
            val edge = min(1f, sqrt((lumAt(x+1,y)-lumAt(x-1,y)).pow(2) + (lumAt(x,y+1)-lumAt(x,y-1)).pow(2)) / 80f)
            val isLine = a>10 && (l < 210f || edge > 0.18f)
            val inside = a>10 && l < 250f
            o[i] = when {
                isLine -> {
                    val dark = 1f - 0.35f*(0.6f + edge*0.7f)
                    Color.argb(max(a,220), (r*dark).toInt().coerceIn(0,255), (g*dark).toInt().coerceIn(0,255), (b*dark).toInt().coerceIn(0,255))
                }
                inside -> {
                    val shade = 1f - 0.18f*((y.toFloat()/h)*0.25f)
                    val detail = 1f + 0.25f*(edge*0.12f)
                    Color.argb(a, (r*shade*detail).toInt().coerceIn(0,255), (g*shade*detail).toInt().coerceIn(0,255), (b*shade*detail).toInt().coerceIn(0,255))
                }
                else -> Color.WHITE
            }
        }
        out.setPixels(o, 0, w, 0, 0, w, h)
        return out
    }

    private fun bone(name:String,parentId:String?,x:Float,y:Float,group:String)=Bone(name=name,parentId=parentId,x=x,y=y,group=group)

    fun generateRig(bitmap: Bitmap?, styleName: String, turnAngle: Int = 0): List<Bone> {
        val report = analyze(bitmap)
        val b = report.bounds ?: RectF(0.25f,0.1f,0.75f,0.9f)
        val bw = b.width(); val bh = b.height(); val cx = b.centerX(); val top = b.top
        val sway = sin(turnAngle * PI.toFloat()/180f) * bw * 0.08f
        val ds = 1f - abs(sin(turnAngle * PI.toFloat()/180f))*0.08f
        fun sx(v:Float)=v.coerceIn(0.05f,0.95f); fun sy(v:Float)=v.coerceIn(0.05f,0.95f)
        val bones = mutableListOf<Bone>()
        val root = bone("Root",null,sx(cx),sy(top+bh*0.95f),"core"); bones += root
        val hips = bone("Hips",root.id,sx(cx+sway*0.2f),sy(top+bh*0.62f),"core"); bones += hips
        val spine = bone("Spine",hips.id,sx(cx+sway*0.15f),sy(top+bh*0.50f),"core"); bones += spine
        val chest = bone("Chest",spine.id,sx(cx+sway*0.1f),sy(top+bh*0.38f),"core"); bones += chest
        val neck = bone("Neck",chest.id,sx(cx),sy(top+bh*0.28f),"head"); bones += neck
        val head = bone("Head",neck.id,sx(cx-sway*0.05f),sy(top+bh*0.18f),"head"); bones += head
        bones += bone("Shoulder.L",chest.id,sx(cx-bw*0.18f*ds),sy(top+bh*0.36f),"armL")
        val armL = bone("Arm.L",bones.last().id,sx(cx-bw*0.30f*ds),sy(top+bh*0.44f),"armL"); bones += armL
        bones += bone("Hand.L",armL.id,sx(cx-bw*0.34f*ds),sy(top+bh*0.56f),"armL")
        bones += bone("Shoulder.R",chest.id,sx(cx+bw*0.18f*ds),sy(top+bh*0.36f),"armR")
        val armR = bone("Arm.R",bones.last().id,sx(cx+bw*0.30f*ds),sy(top+bh*0.44f),"armR"); bones += armR
        bones += bone("Hand.R",armR.id,sx(cx+bw*0.34f*ds),sy(top+bh*0.56f),"armR")
        val legL = bone("Leg.L",hips.id,sx(cx-bw*0.10f*ds),sy(top+bh*0.74f),"legL"); bones += legL
        bones += bone("Foot.L",legL.id,sx(cx-bw*0.12f*ds),sy(top+bh*0.90f),"legL")
        val legR = bone("Leg.R",hips.id,sx(cx+bw*0.10f*ds),sy(top+bh*0.74f),"legR"); bones += legR
        bones += bone("Foot.R",legR.id,sx(cx+bw*0.12f*ds),sy(top+bh*0.90f),"legR")
        return bones // styleName kept by caller metadata
    }

    private fun rotatePoint(x:Float,y:Float,cx:Float,cy:Float,deg:Int): Pair<Float,Float> {
        val r = deg*PI.toFloat()/180f; val cos=cos(r); val sin=sin(r); val dx=x-cx; val dy=y-cy
        return (cx + dx*cos - dy*0.35f*sin) to (cy + dx*sin*0.15f + dy)
    }

    fun renderRigOverlay(base: Bitmap?, bones: List<Bone>, turnAngle: Int, styleName: String, w:Int=960, h:Int=540): Bitmap {
        val bmp = Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        c.drawColor(Color.WHITE)
        base?.let { c.drawBitmap(it, null, Rect(0,0,w,h), Paint(Paint.ANTI_ALIAS_FLAG)) }
        val byId = bones.associateBy { it.id }
        val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(242,56,132,255); strokeWidth = 4f; style = Paint.Style.STROKE }
        for (b in bones) {
            val p = byId[b.parentId] ?: continue
            val (ax,ay)=rotatePoint(b.x*w,b.y*h,w/2f,h/2f,turnAngle)
            val (px,py)=rotatePoint(p.x*w,p.y*h,w/2f,h/2f,turnAngle)
            c.drawLine(px,py,ax,ay,line)
        }
        val dot = Paint(Paint.ANTI_ALIAS_FLAG)
        for (b in bones) {
            val (x,y)=rotatePoint(b.x*w,b.y*h,w/2f,h/2f,turnAngle)
            dot.color = if (b.group.startsWith("arm")||b.group.startsWith("leg")) Color.rgb(255,159,67) else Color.rgb(53,199,89)
            c.drawCircle(x,y,7f,dot)
            dot.style = Paint.Style.STROKE; dot.color = Color.rgb(17,17,34); dot.strokeWidth = 1.5f; c.drawCircle(x,y,7f,dot); dot.style = Paint.Style.FILL
        }
        val bg = Paint().apply { color = Color.argb(190,17,24,39) }
        c.drawRect(12f,12f,320f,44f,bg)
        val txt = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; textSize = 18f }
        c.drawText("Rig overlay • $styleName • ${turnAngle}°", 20f, 33f, txt)
        return bmp
    }

    fun turnaround(base: Bitmap?, bones: List<Bone>, styleName: String): List<TurnaroundFrame> {
        return listOf(0,45,90,135,180,225,270,315).map { ang ->
            val b = generateRig(base, styleName, ang)
            TurnaroundFrame(ang, renderRigOverlay(base,b,ang,styleName), b)
        }
    }
}
