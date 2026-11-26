import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// Schéma = description de la forme d'un utilisateur
const userSchema = new mongoose.Schema(
    {
        username: { type: String, required: true, unique: true, trim: true, minlength: 3 },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        password: { type: String, required: true, minlength: 6 },
    },
    { timestamps: true } // ajoute createdAt et updatedAt automatiquement
);

// Avant chaque sauvegarde, on hashe le mot de passe s'il a changé
userSchema.pre('save', async function () {
    if (!this.isModified('password')) return;
    this.password = await bcrypt.hash(this.password, 10);
});

// Compare un mot de passe saisi avec le hash stocké
userSchema.methods.comparePassword = function (plain) {
    return bcrypt.compare(plain, this.password);
};

export default mongoose.model('User', userSchema);