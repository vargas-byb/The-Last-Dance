package dev.byb.tld.mixin;

import dev.byb.tld.TheLastDance;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.player.Player;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(Player.class)
public class NameMixin {
    @Inject(method = "getDisplayName", at = @At("RETURN"), cancellable = true)
    private void tld$logo(CallbackInfoReturnable<Component> cir) {
        cir.setReturnValue(TheLastDance.comLogo(((Player) (Object) this).getGameProfile().name(), cir.getReturnValue()));
    }
}
