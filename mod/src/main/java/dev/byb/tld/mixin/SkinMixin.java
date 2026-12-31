package dev.byb.tld.mixin;

import dev.byb.tld.TheLastDance;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.world.entity.player.PlayerSkin;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(AbstractClientPlayer.class)
public class SkinMixin {
    @Inject(method = "getSkin", at = @At("RETURN"), cancellable = true)
    private void tld$capa(CallbackInfoReturnable<PlayerSkin> cir) {
        var capa = TheLastDance.capa(((AbstractClientPlayer) (Object) this).getGameProfile().name());
        if (capa == null) return;
        PlayerSkin s = cir.getReturnValue();
        cir.setReturnValue(new PlayerSkin(s.body(), capa, capa, s.model(), s.secure()));
    }
}
