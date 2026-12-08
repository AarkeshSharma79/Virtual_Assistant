import genToken from "../config/token.js"
import User from "../models/user.model.js"
import bcrypt from "bcryptjs"

const isProduction = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER)

const getCookieOptions = () => ({
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: isProduction ? "none" : "lax",
    secure: isProduction
})

const sanitizeUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    assistantName: user.assistantName,
    assistantImage: user.assistantImage,
    history: user.history
})

export const signUp=async (req,res)=>{
try {
    const {name,email,password}=req.body
    if(!name || !email || !password){
        return res.status(400).json({message:"name, email and password are required!"})
    }

    const existEmail=await User.findOne({email})
    if(existEmail){
        return res.status(400).json({message:"email already exists !"})
    }
    if(password.length<6){
        return res.status(400).json({message:"password must be at least 6 characters !"})
    }

    const hashedPassword=await bcrypt.hash(password,10)

    const user=await User.create({
        name,password:hashedPassword,email
    })

    const token=await genToken(user._id)

    res.cookie("token",token,getCookieOptions())

    return res.status(201).json(sanitizeUser(user))

} catch (error) {
       return res.status(500).json({message:`sign up error ${error.message}`})
}
}

export const Login=async (req,res)=>{
try {
    const {email,password}=req.body
    if(!email || !password){
        return res.status(400).json({message:"email and password are required!"})
    }

    const user=await User.findOne({email})
    if(!user){
        return res.status(400).json({message:"email does not exists !"})
    }
   const isMatch=await bcrypt.compare(password,user.password)

   if(!isMatch){
   return res.status(400).json({message:"incorrect password"})
   }

    const token=await genToken(user._id)

    res.cookie("token",token,getCookieOptions())

    return res.status(200).json(sanitizeUser(user))

} catch (error) {
       return res.status(500).json({message:`login error ${error.message}`})
}
}

export const logOut=async (req,res)=>{
    try {
        const { maxAge, ...clearOptions } = getCookieOptions()
        res.clearCookie("token", clearOptions)
         return res.status(200).json({message:"log out successfully"})
    } catch (error) {
         return res.status(500).json({message:`logout error ${error.message}`})
    }
}
        