using Godot;
using MegaCrit.Sts2.Core.Nodes.Combat;

namespace Liubai;

/// <summary>Visual playback only. Damage, block, targeting and turn state stay with the commands.</summary>
internal static class InkMotion
{
    internal const int PalmHitMs = 188;
    internal const int BloomMs = 172;
    internal const int CoverMs = 87;
    internal const int TailHitMs = 213;

    // The sole of the supporting foot, or the lowest resting point for the folded poses.
    // Values are in original 1254 px artwork coordinates, even if the import was downsampled.
    private readonly record struct Pose(string File, int X, int Y, float Size = 1);
    private readonly record struct Beat(int Ms, Pose Pose, float Step = 0, float Lift = 0);

    private static readonly Pose
        Ready = new("ready", 669, 1200), Blink = new("blink", 669, 1200),
        Poise = new("poise", 618, 1143, .945f), Spring = new("spring", 675, 1109, .98f),
        Palm = new("palm", 619, 1086, 1.07f), Follow = new("follow", 606, 1086, 1.06f),
        Recover = new("recover", 640, 1104, .95f), Tuck = new("tuck", 654, 1157, .93f),
        Cover = new("cover", 728, 1068, .89f), Brace = new("brace", 702, 1008, .865f),
        Hurt = new("hurt", 588, 1197, .94f), Down = new("down", 625, 1060, .96f),
        Coil = new("coil", 697, 1175, .99f), Whip = new("whip", 592, 1221, 1.03f),
        Sweep = new("sweep", 561, 1129, 1.14f), Settle = new("settle", 630, 1206, 1.02f),
        Focus = new("focus", 678, 1165, .99f), Bloom = new("bloom", 669, 1177);

    internal static void Attach(NCreatureVisuals body)
    {
        var player = new AnimationPlayer { Name = "AnimationPlayer" };
        var library = new AnimationLibrary();
        var images = new Dictionary<Pose, Texture2D>();
        var returnToIdle = new List<string>();

        void Clip(string name, int lengthMs, params Beat[] beats)
        {
            bool loop = name is "Idle" or "Relaxed";
            var clip = new Animation
            {
                Length = lengthMs / 1000f,
                LoopMode = loop ? Animation.LoopModeEnum.Linear : Animation.LoopModeEnum.None
            };
            int picture = Track(clip, "Visuals/Ink:texture", true);
            int offset = Track(clip, "Visuals/Ink:offset", true);
            int size = Track(clip, "Visuals/Ink:scale", true);
            int motion = Track(clip, "Visuals/Ink:position");
            int shadow = Track(clip, "Visuals/Shadow:position");

            Pose? previous = null;
            foreach (var beat in beats)
            {
                double time = beat.Ms / 1000d;
                var pose = beat.Pose;
                if (pose != previous)
                {
                    if (!images.TryGetValue(pose, out var texture))
                        images[pose] = texture = Art.Texture("motion/" + pose.File);

                    var ratio = texture.GetSize() / 1254f;
                    clip.TrackInsertKey(picture, time, texture);
                    clip.TrackInsertKey(offset, time, new Vector2(-pose.X, -pose.Y) * ratio);
                    clip.TrackInsertKey(size, time, Vector2.One * (.24f * pose.Size) / ratio);
                    previous = pose;
                }
                // The paint, offset and size change together. Only the foot travels between keys.
                clip.TrackInsertKey(motion, time, new Vector2(beat.Step, -beat.Lift));
                clip.TrackInsertKey(shadow, time, new Vector2(beat.Step - 8, -2));
            }

            library.AddAnimation(name, clip);
            if (!loop && name != "Dead") returnToIdle.Add(name);
        }

        Clip("Idle", 5270, new(0, Ready), new(1950, Blink), new(2070, Ready),
            new(4550, Blink), new(4650, Ready));
        Clip("Relaxed", 4230, new(0, Ready), new(2170, Blink), new(2410, Ready));

        // Keep the combat hitbox and intent stationary. Only the drawing lunges forward.
        Beat[] strike =
        [
            new(0, Poise), new(75, Poise, -9), new(105, Spring, 18, 13),
            new(155, Spring, 103, 22), new(PalmHitMs, Palm, 136), new(256, Palm, 136),
            new(275, Follow, 145), new(326, Follow, 142)
        ];
        Clip("Attack", 540, [.. strike, new(367, Recover, 87, 18), new(438, Recover, 14, 13),
            new(471, Poise), new(526, Ready)]);
        Clip("Tail", 530, new(0, Coil), new(98, Coil, -8), new(128, Whip, 35, 5),
            new(173, Whip, 78, 14), new(TailHitMs, Sweep, 128), new(299, Sweep, 128),
            new(355, Settle, 104), new(402, Recover, 50, 18), new(471, Recover, 10, 9), new(515, Ready));
        Clip("Combo", 770, [.. strike, new(348, Coil, 128), new(402, Whip, 132, 9),
            new(460, Sweep, 136), new(554, Sweep, 136), new(596, Settle, 117),
            new(642, Recover, 53, 18), new(711, Recover, 11, 9), new(755, Ready)]);
        Clip("Guard", 425, new(0, Tuck), new(CoverMs, Cover), new(198, Brace, -9),
            new(270, Cover), new(339, Tuck), new(411, Ready));
        foreach (var name in new[] { "Cast", "PowerUp" })
            Clip(name, 440, new(0, Blink), new(55, Focus), new(BloomMs, Bloom), new(228, Bloom, 0, 13),
                new(286, Bloom), new(377, Blink), new(423, Ready));

        Clip("Hit", 305, new(0, Hurt), new(84, Hurt, -26, 9), new(131, Hurt, -26),
            new(202, Tuck, -17), new(289, Ready));
        Clip("Dead", 600, new(0, Hurt), new(95, Hurt, -17), new(184, Tuck, -17),
            new(315, Down, -9), new(485, Down));
        Clip("Revive", 550, new(0, Down), new(140, Tuck), new(245, Poise),
            new(342, Bloom, 0, 19), new(441, Bloom), new(535, Ready));
        Clip("Win", 900, new(0, Focus), new(158, Bloom, 0, 4), new(272, Bloom, 0, 27),
            new(408, Bloom), new(805, Blink), new(885, Ready));

        player.AddAnimationLibrary("", library);
        foreach (var name in returnToIdle) player.AnimationSetNext(name, "Idle");
        player.Autoplay = "Idle";
        body.AddChild(player);
    }

    private static int Track(Animation clip, string path, bool discrete = false)
    {
        int track = clip.AddTrack(Animation.TrackType.Value);
        clip.TrackSetPath(track, path);
        if (discrete)
            clip.ValueTrackSetUpdateMode(track, Animation.UpdateMode.Discrete);
        return track;
    }
}
