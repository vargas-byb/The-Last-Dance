package dev.byb.tld;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import it.unimi.dsi.fastutil.ints.IntList;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.core.ClientAsset;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.FontDescription;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.component.FireworkExplosion;

public class TheLastDance implements ClientModInitializer {
    private static final String RPC = "https://nnyiignbigjiscrrhetm.supabase.co/rest/v1/rpc/tld_cosmeticos";
    private static final String KEY = "sb_publishable_yHJpSYz4FRgOU2MagQkGqQ_OZNcvsix";
    private static final List<String> CAPAS = List.of("virada", "reveillon", "redentor", "ultima-danca", "atelas", "atelas-branca", "byb", "coroa");
    /** nick em minúsculas -> capa ("" = sem capa). Quem está aqui usa o launcher. */
    private static final Map<String, String> JOGADORES = new ConcurrentHashMap<>();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final Random random = new Random();
    private long meiaNoite = Long.MAX_VALUE, offset;
    private int ticks, festa;
    private Path marca;

    public static boolean usaLauncher(String nick) { return JOGADORES.containsKey(nick.toLowerCase(Locale.ROOT)); }

    public static ClientAsset.Texture capa(String nick) {
        String id = JOGADORES.get(nick.toLowerCase(Locale.ROOT));
        if (id == null || !CAPAS.contains(id)) return null;
        if (id.equals("virada") || id.equals("reveillon") || id.equals("redentor") || id.equals("ultima-danca")
            || id.equals("byb") || id.equals("coroa")) {
            long q = System.currentTimeMillis() / 100 % 24;
            if (q > 0) id += "-" + q;
        }
        return new ClientAsset.ResourceTexture(Identifier.fromNamespaceAndPath("thelastdance", "cape/" + id));
    }

    /** O logo na frente do nome de quem usa o launcher. */
    public static Component comLogo(String nick, Component nome) {
        if (!usaLauncher(nick)) return nome;
        Style logo = Style.EMPTY.withFont(new FontDescription.Resource(Identifier.fromNamespaceAndPath("thelastdance", "logo")))
            .withColor(ChatFormatting.WHITE);
        return Component.empty().append(Component.literal("\ue000").withStyle(logo)).append(" ").append(nome);
    }

    @Override
    public void onInitializeClient() {
        Path config = FabricLoader.getInstance().getConfigDir();
        marca = config.resolve("thelastdance-festa");
        try {
            JsonObject c = JsonParser.parseString(Files.readString(config.resolve("thelastdance.json"))).getAsJsonObject();
            meiaNoite = c.get("meiaNoite").getAsLong();
            offset = c.get("offset").getAsLong();
            // A própria capa vale mesmo sem internet.
            JOGADORES.put(c.get("nick").getAsString().toLowerCase(Locale.ROOT), c.get("capa").getAsString());
        } catch (Exception e) {
            System.out.println("[The Last Dance] sem config: " + e);
        }
        ClientTickEvents.END_CLIENT_TICK.register(this::tick);
    }

    private long agora() { return System.currentTimeMillis() + offset; }

    private void tick(Minecraft mc) {
        if (ticks++ % 600 == 0) buscar();
        if (mc.level == null || mc.player == null || agora() < meiaNoite) return;
        if (festa == 0) {
            if (Files.exists(marca)) return;
            try { Files.writeString(marca, "1"); } catch (Exception e) { return; }
            festa = 20 * 90;
            mc.gui.hud.setTitle(Component.literal("Feliz 2027!").withStyle(ChatFormatting.GOLD, ChatFormatting.BOLD));
            mc.gui.hud.setSubtitle(Component.literal("The Last Dance: você ganhou a capa Virada 2027"));
            // Quem estava jogando na virada ganha a capa na hora.
            String eu = mc.player.getGameProfile().name().toLowerCase(Locale.ROOT);
            if (JOGADORES.getOrDefault(eu, "").isEmpty()) JOGADORES.put(eu, "virada");
        }
        if (festa > 0 && festa-- % 8 == 0) fogos(mc);
        if (festa == 0) festa = -1;
    }

    private void fogos(Minecraft mc) {
        int[] cores = { 0xffd646, 0xff7ac8, 0x7dffb0, 0x8fd0ff, 0xffffff, 0xb98cff };
        FireworkExplosion.Shape[] formas = FireworkExplosion.Shape.values();
        var explosao = new FireworkExplosion(formas[random.nextInt(formas.length)],
            IntList.of(cores[random.nextInt(cores.length)]), IntList.of(0xffffff), true, true);
        var p = mc.player;
        mc.level.createFireworks(p.getX() + random.nextInt(33) - 16, p.getY() + 10 + random.nextInt(10),
            p.getZ() + random.nextInt(33) - 16, 0, 0, 0, List.of(explosao), false);
    }

    private void buscar() {
        var pedido = HttpRequest.newBuilder(URI.create(RPC)).header("apikey", KEY).header("Content-Type", "application/json")
            .timeout(Duration.ofSeconds(20)).POST(HttpRequest.BodyPublishers.ofString("{}")).build();
        http.sendAsync(pedido, HttpResponse.BodyHandlers.ofString()).thenAccept(r -> {
            if (r.statusCode() != 200) return;
            for (JsonElement e : JsonParser.parseString(r.body()).getAsJsonArray()) {
                JsonObject o = e.getAsJsonObject();
                // O logo aparece sempre; as capas, só depois da virada.
                JOGADORES.put(o.get("nick").getAsString().toLowerCase(Locale.ROOT), agora() < meiaNoite ? "" : o.get("capa").getAsString());
            }
        }).exceptionally(e -> null);
    }
}
