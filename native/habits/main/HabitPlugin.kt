package com.dailypulse.lift

import android.media.*
import com.getcapacitor.*
import com.getcapacitor.annotation.CapacitorPlugin
import kotlin.random.Random

@CapacitorPlugin(name = "Habits")
class HabitPlugin : Plugin() {
    @PluginMethod fun pending(call: PluginCall) {
        val result = JSObject()
        result.put("actions", HabitAlarms.pending(context))
        call.resolve(result)
    }

    @PluginMethod fun sync(call: PluginCall) {
        val ack = call.getArray("ack") ?: JSArray()
        HabitAlarms.sync(context, call.getArray("rules") ?: JSArray(), (0 until ack.length()).map { ack.getString(it) }.toSet())
        call.resolve()
    }

    private var worker: Thread? = null

    @Synchronized private fun stopAudio() {
        worker?.interrupt()
        worker = null
    }

    override fun handleOnPause() = stopAudio()
    override fun handleOnDestroy() = stopAudio()

    @PluginMethod @Synchronized fun sound(call: PluginCall) {
        stopAudio()
        val mode = call.getString("mode")
        if (mode == "silent") {
            call.resolve()
            return
        }
        val rate = 22050
        val mask = AudioFormat.CHANNEL_OUT_MONO
        val format = AudioFormat.ENCODING_PCM_16BIT
        val track = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build())
            .setAudioFormat(AudioFormat.Builder().setSampleRate(rate).setChannelMask(mask).setEncoding(format).build())
            .setBufferSizeInBytes(maxOf(4096, AudioTrack.getMinBufferSize(rate, mask, format))).build()
        worker = Thread {
            try {
                val samples = ShortArray(512)
                var brown = 0.0
                track.play()
                while (!Thread.currentThread().isInterrupted) {
                    for (i in samples.indices) {
                        val white = Random.nextDouble(-1.0, 1.0)
                        brown = (brown * 0.985 + white * 0.12).coerceIn(-1.0, 1.0)
                        samples[i] = (if (mode == "white") white * 2200 else brown * 5000).toInt().toShort()
                    }
                    if (track.write(samples, 0, samples.size) < 0) break
                }
            } finally {
                track.release()
            }
        }.also { it.start() }
        call.resolve()
    }
}
